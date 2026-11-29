import http from 'http';
import { env } from './config/env';
import { createApp } from './app';
import { initSocketIO } from './lib/socket';
import { prisma } from './lib/prisma';

async function bootstrap() {
  const app = createApp();
  const server = http.createServer(app);
  initSocketIO(server);

  await prisma.$connect();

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
