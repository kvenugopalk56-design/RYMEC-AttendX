import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('production'),
  PORT: z.coerce.number().default(4000),
  FRONTEND_URL: z.string().default('https://rymec-attendx-frontend.vercel.app'),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(12).default('rymec-attendx-dev-jwt-secret-2026'),
  JWT_EXPIRES_IN: z.string().default('12h'),
  CODE_HMAC_SECRET: z.string().min(12).default('rymec-attendx-dev-hmac-secret-2026'),
  ML_SERVICE_URL: z.string().default('http://127.0.0.1:8000'),
  SMTP_HOST: z.string().optional().default('smtp.gmail.com'),
  SMTP_PORT: z.coerce.number().optional().default(465),
  SMTP_USER: z.string().optional().default('rymec.ismart12@gmail.com'),
  SMTP_PASS: z.string().optional().default('ofmjheywujdzmvdb'),
  SMTP_FROM: z.string().optional().default('RYMEC AttendX <rymec.ismart12@gmail.com>'),
  SMS_WEBHOOK_URL: z.string().optional().default(''),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
  throw new Error('Invalid environment configuration');
}

export const env = parsed.data;
