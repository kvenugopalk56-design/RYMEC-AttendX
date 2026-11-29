import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { emitTerminalLog } from '../lib/socket';

export async function logAudit(params: {
  userId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  ipAddress?: string | null;
  details?: Record<string, unknown>;
  terminalLevel?: 'INFO' | 'WARN' | 'ALERT' | 'OK';
  terminalMessage?: string;
}) {
  await prisma.auditLog.create({
    data: {
      userId: params.userId ?? null,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId ?? null,
      ipAddress: params.ipAddress ?? null,
      details: (params.details ?? {}) as Prisma.InputJsonValue,
    },
  });

  emitTerminalLog({
    level: params.terminalLevel ?? 'INFO',
    source: `${params.entityType}:${params.action}`,
    message: params.terminalMessage ?? `${params.action} on ${params.entityType}${params.entityId ? ` (${params.entityId.slice(0, 8)})` : ''}`,
  });
}
