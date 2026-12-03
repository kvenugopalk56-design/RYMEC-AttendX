import http from 'http';
import { env } from './config/env';
import { createApp } from './app';
import { initSocketIO } from './lib/socket';
import { prisma } from './lib/prisma';

async function connectWithRetry(retries = 3, delayMs = 2000) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await prisma.$connect();
      return;
    } catch (err) {
      if (attempt === retries) throw err;
      console.warn(`⏳ Neon DB waking up (attempt ${attempt}/${retries}), retrying in ${delayMs / 1000}s...`);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
}

async function bootstrap() {
  const app = createApp();
  const server = http.createServer(app);
  initSocketIO(server);

  await connectWithRetry();

  server.listen(env.PORT, () => {
    console.log(`🚀 RYMEC AttendX Backend running at http://localhost:${env.PORT}`);
  });
}

if (require.main === module) {
  bootstrap().catch((err) => {
    console.error('❌ Failed to start server:', err);
    process.exit(1);
  });
}
