import http from 'http';
import { startEmbeddedPostgres, ensureSeeded } from '../lib/pglite-server';

async function main() {
  console.log('🐘 Starting local embedded PostgreSQL (PGlite wire-protocol)...');
  const pg = await startEmbeddedPostgres({ port: 5432 });
  process.env.DATABASE_URL = pg.databaseUrl;

  await ensureSeeded(pg.databaseUrl);

  // Import after DATABASE_URL is configured
  const { env } = await import('../config/env');
  const { createApp } = await import('../app');
  const { initSocketIO } = await import('../lib/socket');

  const app = createApp();
  const server = http.createServer(app);
  initSocketIO(server);

  server.listen(env.PORT, () => {
    console.log(`🚀 RYMEC AttendX Backend + PGlite PostgreSQL listening on http://localhost:${env.PORT}`);
    console.log(`📡 PostgreSQL Wire URL: ${pg.databaseUrl}`);
  });

  const shutdown = async () => {
    server.close();
    await pg.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('❌ Failed to launch dev-with-pglite:', err);
  process.exit(1);
});
