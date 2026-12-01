import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env';
import authRoutes from './routes/authRoutes';
import sessionRoutes from './routes/sessionRoutes';
import studentRoutes from './routes/studentRoutes';
import integrityRoutes from './routes/integrityRoutes';
import adminRoutes from './routes/adminRoutes';
import notificationRoutes from './routes/notificationRoutes';
import { errorHandler } from './middleware/errorHandler';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin: [
        env.FRONTEND_URL,
        'http://localhost:5173',
        'https://rymec-attendx-frontend.vercel.app',
        /\.vercel\.app$/,
        /\.trycloudflare\.com$/,
      ],
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
  });
  if (env.NODE_ENV !== 'test' && !process.env.VERCEL) {
    app.use(morgan('dev'));
  }

  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      service: 'RYMEC AttendX API',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/sessions', sessionRoutes);
  app.use('/api/student', studentRoutes);
  app.use('/api/integrity', integrityRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/notifications', notificationRoutes);

  app.use(errorHandler);
  return app;
}
