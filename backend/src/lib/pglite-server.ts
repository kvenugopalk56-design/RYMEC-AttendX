import fs from 'fs';
import path from 'path';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { PrismaClient } from '@prisma/client';

export interface EmbeddedPgHandle {
  port: number;
  databaseUrl: string;
  stop: () => Promise<void>;
}

/**
 * Starts an embedded PostgreSQL wire-protocol server powered by PGlite,
 * applies the Prisma PostgreSQL migration SQL if needed, and returns connection info.
 * Used when external PostgreSQL / Docker is not running locally.
 */
export async function startEmbeddedPostgres(options?: {
  dataDir?: string;
  port?: number;
}): Promise<EmbeddedPgHandle> {
  const dataDir = options?.dataDir ?? path.resolve(process.cwd(), '.pglite-data');
  if (dataDir !== 'memory://' && !fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const db = new PGlite(dataDir === 'memory://' ? undefined : dataDir);
  await db.waitReady;

  const migrationsDir = path.resolve(process.cwd(), 'prisma/migrations');
  const checkTable = await db.query<{ exists: string | null }>(
    `SELECT to_regclass('public.classrooms') AS exists;`
  );

  if (!checkTable.rows[0]?.exists && fs.existsSync(migrationsDir)) {
    const entries = fs
      .readdirSync(migrationsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();

    for (const dirName of entries) {
      const sqlFile = path.join(migrationsDir, dirName, 'migration.sql');
      if (fs.existsSync(sqlFile)) {
        const rawSql = fs.readFileSync(sqlFile, 'utf8').replace(/^\uFEFF/, '');
        await db.exec(rawSql);
      }
    }
  }

  const socketServer = new PGLiteSocketServer({
    db,
    host: '127.0.0.1',
    port: options?.port ?? 0,
  });

  await socketServer.start();
  const port = options?.port && options.port > 0 ? options.port : getListeningPort(socketServer);
  const databaseUrl = `postgresql://postgres:postgres@127.0.0.1:${port}/postgres?schema=public&sslmode=disable&connection_limit=1`;

  return {
    port,
    databaseUrl,
    stop: async () => {
      await socketServer.stop();
      await db.close();
    },
  };
}

function getListeningPort(socketServer: PGLiteSocketServer): number {
  const internalServer = (socketServer as unknown as { server?: { address: () => { port: number } | string | null } }).server;
  const addr = internalServer?.address();
  if (addr && typeof addr === 'object' && 'port' in addr) {
    return addr.port;
  }
  return 5432;
}

export async function ensureSeeded(databaseUrl: string): Promise<void> {
  process.env.DATABASE_URL = databaseUrl;
  const prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
  try {
    const count = await prisma.user.count();
    if (count === 0) {
      const { runSeed } = await import('./seedData');
      await runSeed(prisma);
    }
  } finally {
    await prisma.$disconnect();
  }
}
