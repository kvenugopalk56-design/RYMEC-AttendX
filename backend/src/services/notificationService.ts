import nodemailer from 'nodemailer';
import { Prisma } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../lib/prisma';
import { emitUserNotification } from '../lib/socket';

let transporter: nodemailer.Transporter | null = null;
if (env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS) {
  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });
}

export async function createNotification(params: {
  userId: string;
  category: string;
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
  externalEmail?: string | null;
  externalPhone?: string | null;
}) {
  const notification = await prisma.notification.create({
    data: {
      userId: params.userId,
      category: params.category,
      title: params.title,
      message: params.message,
      metadata: (params.metadata ?? {}) as Prisma.InputJsonValue,
    },
  });

  emitUserNotification(params.userId, notification);

  if (params.externalEmail && transporter) {
    transporter
      .sendMail({
        from: env.SMTP_FROM,
        to: params.externalEmail,
        subject: `[RYMEC AttendX] ${params.title}`,
        text: params.message,
      })
      .catch((err) => console.warn('Optional SMTP dispatch failed:', err.message));
  }

  if (params.externalPhone && env.SMS_WEBHOOK_URL) {
    fetch(env.SMS_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to: params.externalPhone, message: `${params.title}: ${params.message}` }),
    }).catch((err) => console.warn('Optional SMS webhook failed:', err.message));
  }

  return notification;
}

export async function notifyMultipleUsers(
  userIds: string[],
  payload: { category: string; title: string; message: string; metadata?: Record<string, unknown> }
) {
  const uniqueIds = [...new Set(userIds)];
  await Promise.all(
    uniqueIds.map((userId) =>
      createNotification({
        userId,
        category: payload.category,
        title: payload.title,
        message: payload.message,
        metadata: payload.metadata,
      })
    )
  );
}
