import { Router } from 'express';
import { z } from 'zod';
import { AppealStatus, AttendanceStatus, IncidentStatus, RoleName } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AppError, requireAuth, requireRole } from '../middleware/auth';
import { escalateIncidentStatus } from '../services/incidentService';
import { createNotification } from '../services/notificationService';
import { logAudit } from '../services/auditService';

const router = Router();

router.get(
  '/alerts',
  requireAuth,
  requireRole(RoleName.FACULTY, RoleName.ADMIN, RoleName.DEPT_ADMIN),
  async (req, res, next) => {
    try {
      const { role, departmentId, facultyId } = req.user!;
      const whereClause: Record<string, unknown> = {};
      if (role === RoleName.DEPT_ADMIN && departmentId) {
        whereClause.session = { subject: { departmentId } };
      } else if (role === RoleName.FACULTY && facultyId) {
        whereClause.session = { facultyId };
      }

      const alerts = await prisma.proxyAlert.findMany({
        where: whereClause,
        include: {
          student: { include: { user: { select: { fullName: true, email: true } } } },
          session: {
            include: {
              subject: { select: { code: true, name: true } },
              section: { select: { name: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });

      res.json({ success: true, data: alerts });
    } catch (err) {
      next(err);
    }
  }
);

const resolveAlertSchema = z.object({
  resolutionNotes: z.string().min(3),
});

router.post(
  '/alerts/:id/resolve',
  requireAuth,
  requireRole(RoleName.FACULTY, RoleName.ADMIN, RoleName.DEPT_ADMIN),
  async (req, res, next) => {
    try {
      const body = resolveAlertSchema.parse(req.body);
      const updated = await prisma.proxyAlert.update({
        where: { id: String(req.params.id) },
        data: {
          isResolved: true,
          resolvedByUserId: req.user!.userId,
          resolvedAt: new Date(),
          resolutionNotes: body.resolutionNotes,
        },
      });

      await logAudit({
        userId: req.user!.userId,
        action: 'PROXY_ALERT_RESOLVED',
        entityType: 'ProxyAlert',
        entityId: updated.id,
        ipAddress: req.ip,
        terminalLevel: 'OK',
        terminalMessage: `Proxy alert ${updated.id.slice(0, 8)} resolved`,
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/incidents',
  requireAuth,
  requireRole(RoleName.FACULTY, RoleName.ADMIN, RoleName.DEPT_ADMIN),
  async (req, res, next) => {
    try {
      const { role, departmentId, facultyId } = req.user!;
      const whereClause: Record<string, unknown> = {};
      if (role === RoleName.DEPT_ADMIN && departmentId) {
        whereClause.subject = { departmentId };
      } else if (role === RoleName.FACULTY && facultyId) {
        whereClause.createdByFacultyId = facultyId;
      }

      const incidents = await prisma.attendanceIncident.findMany({
        where: whereClause,
        include: {
          student: {
            include: {
              user: { select: { fullName: true, email: true } },
              section: { select: { name: true } },
            },
          },
          subject: { select: { id: true, code: true, name: true } },
          session: { select: { id: true, sessionDate: true, topic: true, room: true } },
          createdByFaculty: { include: { user: { select: { fullName: true } } } },
          appeals: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });

      res.json({ success: true, data: incidents });
    } catch (err) {
      next(err);
    }
  }
);

const updateIncidentSchema = z.object({
  status: z.nativeEnum(IncidentStatus),
  notes: z.string().optional(),
});

router.patch(
  '/incidents/:id',
  requireAuth,
  requireRole(RoleName.FACULTY, RoleName.ADMIN, RoleName.DEPT_ADMIN),
  async (req, res, next) => {
    try {
      const body = updateIncidentSchema.parse(req.body);
      const updated = await escalateIncidentStatus({
        incidentId: String(req.params.id),
        targetStatus: body.status,
        reviewerUserId: req.user!.userId,
        notes: body.notes,
      });
      if (!updated) throw new AppError(404, 'Incident not found', 'NOT_FOUND');

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/appeals',
  requireAuth,
  requireRole(RoleName.FACULTY, RoleName.ADMIN, RoleName.DEPT_ADMIN),
  async (req, res, next) => {
    try {
      const { role, departmentId } = req.user!;
      const whereClause: Record<string, unknown> = {};
      if (role === RoleName.DEPT_ADMIN && departmentId) {
        whereClause.incident = { subject: { departmentId } };
      }

      const appeals = await prisma.studentAppeal.findMany({
        where: whereClause,
        include: {
          student: { include: { user: { select: { fullName: true, email: true } } } },
          incident: {
            include: {
              subject: { select: { code: true, name: true } },
              session: { select: { id: true, sessionDate: true, topic: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      res.json({ success: true, data: appeals });
    } catch (err) {
      next(err);
    }
  }
);

const reviewAppealSchema = z.object({
  status: z.enum(['UNDER_REVIEW', 'APPROVED', 'DENIED']),
  decisionNotes: z.string().min(3),
  markPresentOnApproval: z.boolean().optional().default(true),
});

router.patch(
  '/appeals/:id',
  requireAuth,
  requireRole(RoleName.FACULTY, RoleName.ADMIN, RoleName.DEPT_ADMIN),
  async (req, res, next) => {
    try {
      const body = reviewAppealSchema.parse(req.body);
      const appeal = await prisma.studentAppeal.findUnique({
        where: { id: String(req.params.id) },
        include: {
          student: { include: { user: true } },
          incident: { include: { subject: true } },
        },
      });
      if (!appeal) throw new AppError(404, 'Appeal not found', 'NOT_FOUND');

      const now = new Date();
      const updated = await prisma.$transaction(async (tx) => {
        const up = await tx.studentAppeal.update({
          where: { id: appeal.id },
          data: {
            status: body.status as AppealStatus,
            decisionNotes: body.decisionNotes,
            reviewedByUserId: req.user!.userId,
            reviewedAt: now,
          },
        });

        if (body.status === 'APPROVED') {
          await tx.attendanceIncident.update({
            where: { id: appeal.incidentId },
            data: {
              status: IncidentStatus.DISMISSED,
              reviewedByUserId: req.user!.userId,
              facultyNotes: `Appeal approved: ${body.decisionNotes}`,
            },
          });

          await tx.attendanceRecord.upsert({
            where: {
              sessionId_studentId: {
                sessionId: appeal.incident.sessionId,
                studentId: appeal.studentId,
              },
            },
            update: {
              status: body.markPresentOnApproval
                ? AttendanceStatus.PRESENT
                : AttendanceStatus.EXCUSED,
              remarks: `Appeal approved: ${body.decisionNotes}`,
            },
            create: {
              sessionId: appeal.incident.sessionId,
              studentId: appeal.studentId,
              status: body.markPresentOnApproval
                ? AttendanceStatus.PRESENT
                : AttendanceStatus.EXCUSED,
              remarks: `Appeal approved: ${body.decisionNotes}`,
            },
          });

          await tx.attendanceRequest.updateMany({
            where: {
              sessionId: appeal.incident.sessionId,
              studentId: appeal.studentId,
            },
            data: { status: 'APPROVED' },
          });
        }

        return up;
      });

      await createNotification({
        userId: appeal.student.userId,
        category: 'APPEAL_DECISION',
        title: `Appeal ${body.status}: ${appeal.incident.subject.code}`,
        message: `Your attendance appeal for ${appeal.incident.subject.name} was ${body.status}: ${body.decisionNotes}`,
        metadata: { appealId: appeal.id, status: body.status },
      });

      await logAudit({
        userId: req.user!.userId,
        action: `APPEAL_${body.status}`,
        entityType: 'StudentAppeal',
        entityId: appeal.id,
        ipAddress: req.ip,
        terminalLevel: body.status === 'APPROVED' ? 'OK' : 'WARN',
        terminalMessage: `Appeal for ${appeal.student.usn} (${appeal.incident.subject.code}) -> ${body.status}`,
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
