import { EscalationLevel, IncidentStatus, Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { createNotification, notifyMultipleUsers } from './notificationService';
import { logAudit } from './auditService';

/**
 * Progressive escalation helper:
 * 1st confirmed incident -> WARNING
 * 2nd confirmed incident -> DEPT_NOTIFICATION
 * 3rd+ confirmed incident -> ADMIN_REVIEW
 */
export function computeEscalationLevel(priorConfirmedCount: number, escalateThreshold = 2): EscalationLevel {
  const totalWithCurrent = priorConfirmedCount + 1;
  if (totalWithCurrent >= escalateThreshold + 1) return EscalationLevel.ADMIN_REVIEW;
  if (totalWithCurrent >= escalateThreshold) return EscalationLevel.DEPT_NOTIFICATION;
  return EscalationLevel.WARNING;
}

export async function createOrUpdateRejectionIncident(params: {
  tx?: Prisma.TransactionClient;
  sessionId: string;
  studentId: string;
  subjectId: string;
  facultyId: string;
  reason: string;
  evidenceSummary?: Record<string, unknown>;
}) {
  const db = params.tx ?? prisma;

  const existing = await db.attendanceIncident.findFirst({
    where: {
      sessionId: params.sessionId,
      studentId: params.studentId,
    },
  });

  if (existing) {
    return db.attendanceIncident.update({
      where: { id: existing.id },
      data: {
        reason: params.reason,
        evidenceSummary: (params.evidenceSummary ?? {}) as Prisma.InputJsonValue,
      },
    });
  }

  return db.attendanceIncident.create({
    data: {
      sessionId: params.sessionId,
      studentId: params.studentId,
      subjectId: params.subjectId,
      createdByFacultyId: params.facultyId,
      status: IncidentStatus.REJECTED_REQUEST,
      escalationLevel: EscalationLevel.NONE,
      reason: params.reason,
      evidenceSummary: (params.evidenceSummary ?? {}) as Prisma.InputJsonValue,
    },
  });
}

export async function escalateIncidentStatus(params: {
  incidentId: string;
  targetStatus: IncidentStatus;
  reviewerUserId: string;
  notes?: string;
}) {
  const incident = await prisma.attendanceIncident.findUnique({
    where: { id: params.incidentId },
    include: {
      student: { include: { user: true } },
      subject: true,
    },
  });

  if (!incident) return null;

  let escalationLevel = incident.escalationLevel;
  let confirmedAt = incident.confirmedAt;

  if (params.targetStatus === IncidentStatus.CONFIRMED_PROXY) {
    const priorConfirmed = await prisma.attendanceIncident.count({
      where: {
        studentId: incident.studentId,
        subjectId: incident.subjectId,
        status: IncidentStatus.CONFIRMED_PROXY,
        id: { not: incident.id },
      },
    });

    const policy = await prisma.attendancePolicy.findFirst({
      where: {
        OR: [{ departmentId: incident.subject.departmentId }, { departmentId: null }],
      },
      orderBy: { departmentId: 'desc' },
    });

    escalationLevel = computeEscalationLevel(
      priorConfirmed,
      policy?.escalateAfterConfirmedCount ?? 2
    );
    confirmedAt = new Date();
  } else if (params.targetStatus === IncidentStatus.DISMISSED) {
    escalationLevel = EscalationLevel.NONE;
  }

  const updated = await prisma.attendanceIncident.update({
    where: { id: incident.id },
    data: {
      status: params.targetStatus,
      escalationLevel,
      reviewedByUserId: params.reviewerUserId,
      facultyNotes: params.notes ?? incident.facultyNotes,
      confirmedAt,
    },
  });

  await createNotification({
    userId: incident.student.userId,
    category: 'INCIDENT_UPDATED',
    title: `Integrity Monitor Update: ${incident.subject.code}`,
    message: `Your incident record for ${incident.subject.name} is now marked ${params.targetStatus.replace(/_/g, ' ')} (${escalationLevel}).`,
    metadata: { incidentId: incident.id, status: params.targetStatus, escalationLevel },
  });

  if (
    escalationLevel === EscalationLevel.DEPT_NOTIFICATION ||
    escalationLevel === EscalationLevel.ADMIN_REVIEW
  ) {
    const deptAdmins = await prisma.user.findMany({
      where: {
        role: { name: { in: ['DEPT_ADMIN', 'ADMIN'] } },
        OR: [{ departmentId: incident.subject.departmentId }, { departmentId: null }],
      },
      select: { id: true },
    });

    await notifyMultipleUsers(
      deptAdmins.map((u) => u.id),
      {
        category: 'INCIDENT_ESCALATED',
        title: `Escalated Integrity Incident (${incident.student.usn})`,
        message: `${incident.student.user.fullName} (${incident.student.usn}) reached ${escalationLevel} in ${incident.subject.code}.`,
        metadata: { incidentId: incident.id, studentId: incident.studentId, escalationLevel },
      }
    );
  }

  await logAudit({
    userId: params.reviewerUserId,
    action: `INCIDENT_${params.targetStatus}`,
    entityType: 'AttendanceIncident',
    entityId: incident.id,
    terminalLevel: params.targetStatus === IncidentStatus.CONFIRMED_PROXY ? 'ALERT' : 'INFO',
    terminalMessage: `Incident ${incident.id.slice(0, 8)} for ${incident.student.usn} -> ${params.targetStatus} (${escalationLevel})`,
  });

  return updated;
}
