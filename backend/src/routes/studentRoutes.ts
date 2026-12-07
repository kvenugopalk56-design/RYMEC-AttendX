import { Router } from 'express';
import { z } from 'zod';
import { AppealStatus, AttendanceStatus, RoleName } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AppError, requireAuth, requireRole } from '../middleware/auth';
import { logAudit } from '../services/auditService';
import { createNotification } from '../services/notificationService';

const router = Router();

router.get('/dashboard', requireAuth, requireRole(RoleName.STUDENT), async (req, res, next) => {
  try {
    const studentId = req.user!.studentId;
    if (!studentId) throw new AppError(404, 'Student profile not found', 'NOT_FOUND');

    const student = await prisma.student.findUnique({
      where: { id: studentId },
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true } },
        department: true,
        section: { include: { semester: true } },
        devices: true,
      },
    });
    if (!student) throw new AppError(404, 'Student not found', 'NOT_FOUND');

    const [enrollments, records, requests, timetables, sessions, incidents, appeals, notifications] =
      await Promise.all([
        prisma.enrollment.findMany({
          where: { studentId, isActive: true },
          include: {
            subject: {
              include: {
                primaryFaculty: { include: { user: { select: { fullName: true } } } },
              },
            },
          },
        }),
        prisma.attendanceRecord.findMany({
          where: { studentId },
          include: {
            session: {
              include: { subject: { select: { id: true, code: true, name: true } } },
            },
          },
          orderBy: { markedAt: 'desc' },
        }),
        prisma.attendanceRequest.findMany({
          where: { studentId },
          include: {
            session: {
              include: {
                subject: { select: { id: true, code: true, name: true } },
                section: { select: { name: true } },
              },
            },
          },
          orderBy: { submittedAt: 'desc' },
        }),
        prisma.timetable.findMany({
          where: { sectionId: student.sectionId },
          include: {
            subject: { select: { id: true, code: true, name: true } },
            faculty: { include: { user: { select: { fullName: true } } } },
          },
          orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
        }),
        prisma.classSession.findMany({
          where: {
            sectionId: student.sectionId,
            status: { in: ['SCHEDULED', 'ACTIVE', 'VERIFICATION_OPEN'] },
          },
          include: {
            subject: { select: { id: true, code: true, name: true } },
            section: { select: { name: true } },
            classroom: { select: { id: true, name: true, building: true, radiusMeters: true } },
            faculty: { include: { user: { select: { fullName: true } } } },
            codes: {
              where: { isActive: true, expiresAt: { gt: new Date() } },
              select: { id: true, issuedAt: true, expiresAt: true },
              take: 1,
            },
          },
          orderBy: { scheduledStart: 'asc' },
        }),
        prisma.attendanceIncident.findMany({
          where: { studentId },
          include: {
            subject: { select: { code: true, name: true } },
            session: { select: { sessionDate: true, topic: true } },
            appeals: true,
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.studentAppeal.findMany({
          where: { studentId },
          include: {
            incident: {
              include: {
                subject: { select: { code: true, name: true } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.notification.findMany({
          where: { userId: req.user!.userId },
          orderBy: { createdAt: 'desc' },
          take: 20,
        }),
      ]);

    const reqBySession = new Map(requests.map((r) => [r.sessionId, r]));
    const recBySession = new Map(records.map((r) => [r.sessionId, r]));

    // Subject-wise breakdown
    const subjectStats = enrollments.map((en) => {
      const subRecords = records.filter((r) => r.session.subjectId === en.subjectId);
      const present = subRecords.filter(
        (r) => r.status === AttendanceStatus.PRESENT || r.status === AttendanceStatus.EXCUSED
      ).length;
      const absent = subRecords.filter((r) => r.status === AttendanceStatus.ABSENT).length;
      const total = subRecords.length;
      const percentage = total > 0 ? Number(((present / total) * 100).toFixed(1)) : 100;
      return {
        subjectId: en.subjectId,
        code: en.subject.code,
        name: en.subject.name,
        facultyName: en.subject.primaryFaculty?.user.fullName ?? 'Assigned Faculty',
        minRequiredPct: en.subject.minAttendancePct,
        totalClasses: total,
        presentClasses: present,
        absentClasses: absent,
        percentage,
        belowThreshold: total > 0 && percentage < en.subject.minAttendancePct,
      };
    });

    const totalClasses = records.length;
    const presentClasses = records.filter(
      (r) => r.status === AttendanceStatus.PRESENT || r.status === AttendanceStatus.EXCUSED
    ).length;
    const absentClasses = records.filter((r) => r.status === AttendanceStatus.ABSENT).length;
    const overallPct =
      totalClasses > 0 ? Number(((presentClasses / totalClasses) * 100).toFixed(1)) : 100;

    // Calendar entries grouped by YYYY-MM-DD
    const calendarEntries = records.map((r) => ({
      id: r.id,
      date: r.session.sessionDate.toISOString().slice(0, 10),
      subjectCode: r.session.subject.code,
      subjectName: r.session.subject.name,
      status: r.status,
      method: r.method,
    }));

    const activeAndUpcomingSessions = sessions.map((s) => {
      const rec = recBySession.get(s.id);
      return {
        id: s.id,
        subject: s.subject,
        section: s.section,
        classroom: s.classroom,
        facultyName: s.faculty.user.fullName,
        room: s.room,
        topic: s.topic,
        status: s.status,
        attendanceMethod: s.attendanceMethod,
        gpsRadiusMeters: s.gpsRadiusMeters,
        maxGpsAccuracyMeters: s.maxGpsAccuracyMeters,
        scheduledStart: s.scheduledStart,
        scheduledEnd: s.scheduledEnd,
        codeWindowOpen: s.status === 'VERIFICATION_OPEN' && s.codes.length > 0,
        activeCodeExpiresAt: s.codes[0]?.expiresAt ?? null,
        myRequest: reqBySession.get(s.id) ?? null,
        myRecord: rec
          ? {
              id: rec.id,
              status: rec.status,
              method: rec.method,
              markedAt: rec.markedAt,
              remarks: rec.remarks,
            }
          : null,
      };
    });

    const pendingApprovals = requests.filter((r) => r.status === 'PENDING');

    res.json({
      success: true,
      data: {
        profile: {
          id: student.id,
          usn: student.usn,
          fullName: student.user.fullName,
          email: student.user.email,
          department: student.department,
          section: student.section,
          barcodeToken: student.barcodeToken,
          devices: student.devices,
        },
        summary: {
          totalClasses,
          presentClasses,
          absentClasses,
          overallPercentage: overallPct,
          pendingCount: pendingApprovals.length,
        },
        subjectStats,
        calendarEntries,
        timetable: timetables,
        sessions: activeAndUpcomingSessions,
        pendingApprovals,
        recentRecords: records.slice(0, 20),
        incidents,
        appeals,
        notifications,
      },
    });
  } catch (err) {
    next(err);
  }
});

const simulatorSchema = z.object({
  subjectId: z.string().optional(),
  attendNext: z.coerce.number().int().min(0).max(60).default(0),
  missNext: z.coerce.number().int().min(0).max(60).default(0),
  targetPct: z.coerce.number().min(50).max(99).default(75),
});

router.post('/simulator', requireAuth, requireRole(RoleName.STUDENT), async (req, res, next) => {
  try {
    const body = simulatorSchema.parse(req.body);
    const studentId = req.user!.studentId!;

    const records = await prisma.attendanceRecord.findMany({
      where: {
        studentId,
        ...(body.subjectId ? { session: { subjectId: body.subjectId } } : {}),
      },
    });

    const currentTotal = records.length;
    const currentPresent = records.filter(
      (r) => r.status === AttendanceStatus.PRESENT || r.status === AttendanceStatus.EXCUSED
    ).length;

    const currentPct =
      currentTotal > 0 ? Number(((currentPresent / currentTotal) * 100).toFixed(2)) : 100;

    const projectedTotal = currentTotal + body.attendNext + body.missNext;
    const projectedPresent = currentPresent + body.attendNext;
    const projectedPct =
      projectedTotal > 0 ? Number(((projectedPresent / projectedTotal) * 100).toFixed(2)) : 100;

    // Classes needed consecutively to reach targetPct
    const targetRatio = body.targetPct / 100;
    let classesNeededForTarget = 0;
    if (projectedPct < body.targetPct && targetRatio < 1) {
      classesNeededForTarget = Math.max(
        0,
        Math.ceil((targetRatio * projectedTotal - projectedPresent) / (1 - targetRatio))
      );
    }

    // Safe classes can miss while staying >= targetPct
    const maxMissable =
      projectedPct >= body.targetPct && targetRatio > 0
        ? Math.max(0, Math.floor(projectedPresent / targetRatio - projectedTotal))
        : 0;

    res.json({
      success: true,
      data: {
        currentTotal,
        currentPresent,
        currentPct,
        projectedTotal,
        projectedPresent,
        projectedPct,
        targetPct: body.targetPct,
        classesNeededForTarget,
        safeClassesCanMiss: maxMissable,
      },
    });
  } catch (err) {
    next(err);
  }
});

const appealSchema = z.object({
  incidentId: z.string().min(1),
  statement: z.string().min(10, 'Please explain why you were present (at least 10 characters)'),
  supportingNote: z.string().optional(),
});

router.post('/appeals', requireAuth, requireRole(RoleName.STUDENT), async (req, res, next) => {
  try {
    const body = appealSchema.parse(req.body);
    const studentId = req.user!.studentId!;

    const incident = await prisma.attendanceIncident.findUnique({
      where: { id: body.incidentId },
      include: {
        subject: true,
        createdByFaculty: { include: { user: true } },
      },
    });
    if (!incident || incident.studentId !== studentId) {
      throw new AppError(404, 'Incident record not found', 'NOT_FOUND');
    }

    const existingOpen = await prisma.studentAppeal.findFirst({
      where: {
        incidentId: incident.id,
        status: { in: [AppealStatus.PENDING, AppealStatus.UNDER_REVIEW] },
      },
    });
    if (existingOpen) {
      throw new AppError(409, 'An active appeal already exists for this incident', 'APPEAL_EXISTS');
    }

    const appeal = await prisma.studentAppeal.create({
      data: {
        incidentId: incident.id,
        studentId,
        statement: body.statement,
        supportingNote: body.supportingNote ?? null,
        status: AppealStatus.PENDING,
      },
    });

    await createNotification({
      userId: incident.createdByFaculty.userId,
      category: 'NEW_APPEAL',
      title: `New Student Appeal (${incident.subject.code})`,
      message: `A student submitted an attendance appeal for ${incident.subject.name}.`,
      metadata: { appealId: appeal.id, incidentId: incident.id },
    });

    await logAudit({
      userId: req.user!.userId,
      action: 'APPEAL_SUBMITTED',
      entityType: 'StudentAppeal',
      entityId: appeal.id,
      ipAddress: req.ip,
      terminalLevel: 'INFO',
      terminalMessage: `Student appeal submitted for incident ${incident.id.slice(0, 8)}`,
    });

    res.status(201).json({ success: true, data: appeal });
  } catch (err) {
    next(err);
  }
});

export default router;
