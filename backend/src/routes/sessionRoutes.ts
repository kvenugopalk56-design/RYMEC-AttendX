import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import {
  AttendanceStatus,
  DeviceStatus,
  IncidentStatus,
  Prisma,
  RequestStatus,
  RoleName,
  SessionStatus,
  VerificationMethod,
} from '@prisma/client';
import { prisma } from '../lib/prisma';
import { AppError, requireAuth, requireRole } from '../middleware/auth';
import {
  extractSubnetPrefix,
  generateDynamicCode,
  hashAttendanceCode,
  verifyAttendanceCodeHash,
} from '../lib/crypto';
import { evaluateGpsSpoofingIndicators, haversineDistanceMeters } from '../lib/geo';
import { emitSessionEvent, emitTerminalLog } from '../lib/socket';
import { logAudit } from '../services/auditService';
import { createNotification, notifyMultipleUsers } from '../services/notificationService';
import { evaluateSubmissionAnomaly, persistProxyAlertIfFlagged } from '../services/anomalyService';
import { createOrUpdateRejectionIncident } from '../services/incidentService';

const router = Router();

const codeSubmitLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 12,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many code submission attempts. Please wait before retrying.',
    },
  },
});

const gpsSubmitLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many GPS attendance attempts. Please wait before retrying.',
    },
  },
});

/**
 * GET /api/sessions
 * Role-scoped list of class sessions (never exposes codeHash or plaintext codes).
 */
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { role, facultyId, studentId, departmentId } = req.user!;
    let whereClause: Record<string, unknown> = {};

    if (role === RoleName.FACULTY && facultyId) {
      whereClause = { facultyId };
    } else if (role === RoleName.STUDENT && studentId) {
      const student = await prisma.student.findUnique({ where: { id: studentId }, select: { sectionId: true } });
      whereClause = {
        sectionId: student?.sectionId,
      };
    } else if (role === RoleName.DEPT_ADMIN && departmentId) {
      whereClause = { subject: { departmentId } };
    }

    const sessions = await prisma.classSession.findMany({
      where: whereClause,
      include: {
        subject: { select: { id: true, code: true, name: true, credits: true } },
        section: { select: { id: true, name: true } },
        classroom: { select: { id: true, name: true, building: true, radiusMeters: true } },
        faculty: { include: { user: { select: { fullName: true, email: true } } } },
        codes: {
          where: { isActive: true, expiresAt: { gt: new Date() } },
          select: { id: true, issuedAt: true, expiresAt: true, isActive: true, usageCount: true },
          take: 1,
        },
        _count: {
          select: { requests: true, records: true, proxyAlerts: true },
        },
      },
      orderBy: [{ sessionDate: 'desc' }, { scheduledStart: 'desc' }],
      take: 50,
    });

    const sanitized = sessions.map((s) => ({
      ...s,
      hasActiveCode: s.codes.length > 0,
      activeCodeMeta: s.codes[0] ?? null,
      codes: undefined,
    }));

    res.json({ success: true, data: sanitized });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/sessions/student-performance
 * Faculty/Admin student attendance performance grouped/filterable by Branch, Semester, Section & Performance tier.
 */
router.get(
  '/student-performance',
  requireAuth,
  requireRole(RoleName.FACULTY, RoleName.ADMIN, RoleName.DEPT_ADMIN),
  async (req, res, next) => {
    try {
      const branch = typeof req.query.branch === 'string' ? req.query.branch.toUpperCase().trim() : undefined;
      const semester = req.query.semester ? Number(req.query.semester) : undefined;
      const sectionLetter = typeof req.query.section === 'string' ? req.query.section.toUpperCase().trim() : undefined;

      const students = await prisma.student.findMany({
        where: {
          ...(branch && branch !== 'ALL' ? { department: { code: branch } } : {}),
          ...(semester && !Number.isNaN(semester) ? { section: { semester: { number: semester } } } : {}),
        },
        include: {
          user: { select: { fullName: true, email: true, phone: true, avatarUrl: true, isActive: true } },
          department: { select: { code: true, name: true } },
          section: { include: { semester: { select: { number: true, label: true } } } },
          devices: { where: { status: DeviceStatus.ACTIVE }, select: { id: true } },
          enrollments: {
            where: { isActive: true },
            include: {
              subject: { select: { id: true, code: true, name: true, minAttendancePct: true } },
            },
          },
          attendanceRecords: {
            include: {
              session: {
                include: {
                  subject: { select: { id: true, code: true, name: true, minAttendancePct: true } },
                },
              },
            },
          },
        },
        orderBy: { usn: 'asc' },
      });

      const filtered = sectionLetter && sectionLetter !== 'ALL'
        ? students.filter((s) => s.section.name.toUpperCase().endsWith(sectionLetter))
        : students;

      const rows = filtered.map((st) => {
        const total = st.attendanceRecords.length;
        const present = st.attendanceRecords.filter(
          (r) => r.status === AttendanceStatus.PRESENT || r.status === AttendanceStatus.EXCUSED
        ).length;
        const absent = st.attendanceRecords.filter((r) => r.status === AttendanceStatus.ABSENT).length;
        const percentage = total > 0 ? Number(((present / total) * 100).toFixed(1)) : 100;

        let performanceTier: 'EXCELLENT' | 'ON_TRACK' | 'AT_RISK' | 'NO_CLASSES' = 'NO_CLASSES';
        if (total > 0) {
          if (percentage >= 85) performanceTier = 'EXCELLENT';
          else if (percentage >= 75) performanceTier = 'ON_TRACK';
          else performanceTier = 'AT_RISK';
        }

        const subjectMap = new Map<
          string,
          { code: string; name: string; minRequiredPct: number; present: number; total: number }
        >();
        for (const en of st.enrollments) {
          subjectMap.set(en.subject.id, {
            code: en.subject.code,
            name: en.subject.name,
            minRequiredPct: en.subject.minAttendancePct ?? 75,
            present: 0,
            total: 0,
          });
        }
        for (const rec of st.attendanceRecords) {
          const subj = rec.session.subject;
          const entry = subjectMap.get(subj.id) ?? {
            code: subj.code,
            name: subj.name,
            minRequiredPct: subj.minAttendancePct ?? 75,
            present: 0,
            total: 0,
          };
          entry.total += 1;
          if (rec.status === AttendanceStatus.PRESENT || rec.status === AttendanceStatus.EXCUSED) {
            entry.present += 1;
          }
          subjectMap.set(subj.id, entry);
        }

        const subjects = Array.from(subjectMap.values()).map((sub) => {
          const pct = sub.total > 0 ? Number(((sub.present / sub.total) * 100).toFixed(1)) : 100;
          const atRisk = sub.total > 0 && pct < sub.minRequiredPct;
          return {
            ...sub,
            absent: sub.total - sub.present,
            percentage: pct,
            atRisk,
          };
        });

        return {
          studentId: st.id,
          usn: st.usn,
          fullName: st.user.fullName,
          email: st.user.email,
          phone: st.user.phone,
          avatarUrl: st.user.avatarUrl,
          isActive: st.user.isActive,
          branch: st.department.code,
          departmentName: st.department.name,
          semesterNumber: st.section.semester.number,
          semesterLabel: st.section.semester.label,
          sectionName: st.section.name,
          sectionLetter: st.section.name.slice(-1),
          batchYear: st.batchYear,
          accommodation: st.accommodation || 'Day Scholar',
          barcodeToken: st.barcodeToken,
          parentEmail: st.parentEmail,
          parentPhone: st.parentPhone,
          activeDevicesCount: st.devices.length,
          totalClasses: total,
          presentClasses: present,
          absentClasses: absent,
          percentage,
          performanceTier,
          subjects,
        };
      });

      res.json({
        success: true,
        data: {
          summary: {
            totalStudents: rows.length,
            excellentCount: rows.filter((r) => r.performanceTier === 'EXCELLENT').length,
            onTrackCount: rows.filter((r) => r.performanceTier === 'ON_TRACK').length,
            atRiskCount: rows.filter((r) => r.performanceTier === 'AT_RISK').length,
          },
          students: rows,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

const createSessionSchema = z.object({
  subjectId: z.string().min(1),
  sectionId: z.string().optional(),
  branch: z.string().optional(),
  semester: z.coerce.number().min(1).max(8).optional(),
  section: z.string().optional(),
  classroomId: z.string().optional(),
  room: z.string().min(1),
  topic: z.string().optional(),
  durationMinutes: z.coerce.number().min(15).max(180).default(60),
  openInFinalWindowNow: z.boolean().default(true),
  attendanceMethod: z
    .enum([VerificationMethod.DYNAMIC_CODE, VerificationMethod.GPS, VerificationMethod.BARCODE_SCAN])
    .default(VerificationMethod.DYNAMIC_CODE),
  gpsLatitude: z.number().min(-90).max(90).optional(),
  gpsLongitude: z.number().min(-180).max(180).optional(),
  gpsAccuracy: z.number().min(0).optional(),
  gpsRadiusMeters: z.coerce.number().int().min(10).max(500).optional(),
  barcodeRequired: z.boolean().default(false),
  wifiSsidExpected: z.string().optional(),
});

router.post(
  '/',
  requireAuth,
  requireRole(RoleName.FACULTY, RoleName.ADMIN),
  async (req, res, next) => {
    try {
      const body = createSessionSchema.parse(req.body);
      const subject = await prisma.subject.findUnique({ where: { id: body.subjectId } });
      if (!subject) throw new AppError(404, 'Subject not found', 'NOT_FOUND');

      let resolvedSectionId = body.sectionId;
      if (!resolvedSectionId && body.branch && body.semester && body.section) {
        const branchCode = body.branch.toUpperCase().trim();
        const secLetter = body.section.toUpperCase().trim();
        const [dept, sem] = await Promise.all([
          prisma.department.upsert({
            where: { code: branchCode },
            update: {},
            create: { code: branchCode, name: `${branchCode} Engineering`, building: 'Academic Block' },
          }),
          prisma.semester.upsert({
            where: { label: `Semester ${body.semester}` },
            update: {},
            create: {
              number: body.semester,
              label: `Semester ${body.semester}`,
              startDate: new Date(new Date().getFullYear(), 0, 1),
              endDate: new Date(new Date().getFullYear(), 11, 31),
              isCurrent: true,
            },
          }),
        ]);

        const sectionName = `${branchCode}-${body.semester}${secLetter}`;
        const secRecord = await prisma.section.upsert({
          where: {
            name_departmentId_semesterId: {
              name: sectionName,
              departmentId: dept.id,
              semesterId: sem.id,
            },
          },
          update: {},
          create: {
            name: sectionName,
            departmentId: dept.id,
            semesterId: sem.id,
            roomDefault: body.room,
          },
        });
        resolvedSectionId = secRecord.id;
      }

      if (!resolvedSectionId) {
        throw new AppError(400, 'Please select Branch, Semester, and Section', 'SECTION_REQUIRED');
      }

      const facultyId = req.user!.facultyId ?? subject.primaryFacultyId;
      if (!facultyId) {
        throw new AppError(400, 'No faculty profile associated with this session', 'INVALID_FACULTY');
      }

      // Check institutional/department policy for selected attendance method
      const policy = await prisma.attendancePolicy.findFirst({
        where: {
          OR: [{ departmentId: subject.departmentId }, { departmentId: null }],
        },
        orderBy: { departmentId: 'desc' },
      });

      if (body.attendanceMethod === VerificationMethod.GPS && policy && !policy.gpsEnabled) {
        throw new AppError(400, 'GPS attendance is currently disabled by administrator policy.', 'GPS_DISABLED');
      }
      if (body.attendanceMethod === VerificationMethod.BARCODE_SCAN && policy && !policy.barcodeEnabled) {
        throw new AppError(400, 'Barcode attendance is currently disabled by administrator policy.', 'BARCODE_DISABLED');
      }

      let resolvedClassroom: {
        id: string;
        name: string;
        latitude: number;
        longitude: number;
        radiusMeters: number;
        isActive: boolean;
      } | null = null;

      if (body.classroomId) {
        resolvedClassroom = await prisma.classroom.findUnique({ where: { id: body.classroomId } });
      } else if (body.room) {
        resolvedClassroom = await prisma.classroom.findUnique({ where: { name: body.room.trim() } });
      }

      const hasTeacherGps =
        body.gpsLatitude !== undefined && body.gpsLongitude !== undefined;

      if (body.attendanceMethod === VerificationMethod.GPS && !hasTeacherGps) {
        if (!resolvedClassroom || !resolvedClassroom.isActive) {
          throw new AppError(
            400,
            'Teacher GPS coordinates or an active classroom geofence are required for GPS attendance.',
            'CLASSROOM_GPS_REQUIRED'
          );
        }
      }

      const now = new Date();
      const scheduledStart = body.openInFinalWindowNow
        ? new Date(now.getTime() - (body.durationMinutes - 8) * 60 * 1000)
        : now;
      const scheduledEnd = new Date(scheduledStart.getTime() + body.durationMinutes * 60 * 1000);
      const verificationOpensAt = new Date(scheduledEnd.getTime() - 10 * 60 * 1000);

      // Auto-collect & enroll all registered students belonging to this section
      const sectionStudents = await prisma.student.findMany({
        where: { sectionId: resolvedSectionId },
        select: { id: true },
      });

      const initialStatus =
        body.attendanceMethod === VerificationMethod.DYNAMIC_CODE
          ? SessionStatus.ACTIVE
          : SessionStatus.VERIFICATION_OPEN;

      const requestedRadius =
        body.gpsRadiusMeters ??
        (resolvedClassroom?.radiusMeters ?? policy?.defaultGpsRadiusMeters ?? 30);

      const session = await prisma.classSession.create({
        data: {
          subjectId: body.subjectId,
          facultyId,
          sectionId: resolvedSectionId,
          classroomId: resolvedClassroom?.id ?? null,
          sessionDate: now,
          scheduledStart,
          scheduledEnd,
          verificationOpensAt,
          startedAt: now,
          room: resolvedClassroom?.name ?? body.room,
          topic: body.topic ?? `${subject.name} Lecture`,
          status: initialStatus,
          attendanceMethod: body.attendanceMethod,
          barcodeRequired:
            body.attendanceMethod === VerificationMethod.BARCODE_SCAN ? true : body.barcodeRequired,
          wifiSsidExpected: body.wifiSsidExpected ?? 'RYMEC-CAMPUS-5G',
          gpsLatitude:
            body.attendanceMethod === VerificationMethod.GPS
              ? body.gpsLatitude ?? resolvedClassroom!.latitude
              : null,
          gpsLongitude:
            body.attendanceMethod === VerificationMethod.GPS
              ? body.gpsLongitude ?? resolvedClassroom!.longitude
              : null,
          gpsRadiusMeters:
            body.attendanceMethod === VerificationMethod.GPS
              ? requestedRadius
              : null,
          maxGpsAccuracyMeters:
            body.attendanceMethod === VerificationMethod.GPS
              ? policy?.maxGpsAccuracyMeters ?? 30
              : null,
        },
        include: {
          subject: true,
          section: true,
          classroom: true,
        },
      });

      if (sectionStudents.length > 0) {
        await prisma.enrollment.createMany({
          data: sectionStudents.map((st) => ({
            studentId: st.id,
            subjectId: body.subjectId,
            isActive: true,
          })),
          skipDuplicates: true,
        });
      }

      await logAudit({
        userId: req.user!.userId,
        action: 'SESSION_CREATED',
        entityType: 'ClassSession',
        entityId: session.id,
        ipAddress: req.ip,
        terminalLevel: 'OK',
        terminalMessage: `Session started for ${subject.code} (${session.section.name}) in ${session.room}`,
      });

      emitSessionEvent(session.id, 'session:started', session);
      res.status(201).json({ success: true, data: session });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/start',
  requireAuth,
  requireRole(RoleName.FACULTY, RoleName.ADMIN),
  async (req, res, next) => {
    try {
      const session = await prisma.classSession.findUnique({
        where: { id: String(req.params.id) },
        include: { subject: true, section: true },
      });
      if (!session) throw new AppError(404, 'Session not found', 'NOT_FOUND');

      if (req.user!.role === RoleName.FACULTY && session.facultyId !== req.user!.facultyId) {
        throw new AppError(403, 'You are not assigned to this class session', 'FORBIDDEN');
      }
      if (session.status === SessionStatus.FINALIZED) {
        throw new AppError(400, 'Session is already finalized', 'SESSION_FINALIZED');
      }

      const updated = await prisma.classSession.update({
        where: { id: session.id },
        data: {
          status: SessionStatus.ACTIVE,
          startedAt: session.startedAt ?? new Date(),
        },
        include: { subject: true, section: true },
      });

      await logAudit({
        userId: req.user!.userId,
        action: 'SESSION_STARTED',
        entityType: 'ClassSession',
        entityId: session.id,
        ipAddress: req.ip,
        terminalLevel: 'OK',
        terminalMessage: `Class ${session.subject.code} (${session.section.name}) marked ACTIVE`,
      });

      emitSessionEvent(session.id, 'session:started', updated);
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

const generateCodeSchema = z.object({
  overrideFinalWindow: z.boolean().optional().default(false),
});

/**
 * POST /api/sessions/:id/generate-code
 * Generates a cryptographically random 6-char A-Z0-9 code valid for 90 seconds.
 * Stores ONLY HMAC-SHA256 hash. Returns plaintext code ONLY to authorized Faculty/Admin.
 */
router.post(
  '/:id/generate-code',
  requireAuth,
  requireRole(RoleName.FACULTY, RoleName.ADMIN),
  async (req, res, next) => {
    try {
      const body = generateCodeSchema.parse(req.body ?? {});
      const session = await prisma.classSession.findUnique({
        where: { id: String(req.params.id) },
        include: { subject: true, section: true },
      });
      if (!session) throw new AppError(404, 'Session not found', 'NOT_FOUND');

      if (req.user!.role === RoleName.FACULTY && session.facultyId !== req.user!.facultyId) {
        throw new AppError(403, 'Only assigned faculty can generate codes for this session', 'FORBIDDEN');
      }

      if (session.status === SessionStatus.FINALIZED || session.status === SessionStatus.CANCELLED) {
        throw new AppError(400, 'Cannot generate code for finalized or cancelled session', 'INVALID_STATE');
      }

      const policy = await prisma.attendancePolicy.findFirst({
        where: {
          OR: [{ departmentId: session.subject.departmentId }, { departmentId: null }],
        },
        orderBy: { departmentId: 'desc' },
      });

      const now = new Date();
      const finalWindowMinutes = policy?.finalWindowMinutes ?? 10;
      const validitySeconds = policy?.codeValiditySeconds ?? 90;
      const opensAt =
        session.verificationOpensAt ??
        new Date(session.scheduledEnd.getTime() - finalWindowMinutes * 60 * 1000);

      if (policy?.enforceFinalWindow && !body.overrideFinalWindow && now < opensAt) {
        const minsLeft = Math.ceil((opensAt.getTime() - now.getTime()) / 60000);
        throw new AppError(
          400,
          `Verification opens during the final ${finalWindowMinutes} minutes of class (${minsLeft} min remaining).`,
          'OUTSIDE_FINAL_WINDOW'
        );
      }

      const rawCode = generateDynamicCode(6);
      const codeHash = hashAttendanceCode(rawCode, session.id);
      const expiresAt = new Date(now.getTime() + validitySeconds * 1000);
      const facultyId = session.facultyId;

      const createdCode = await prisma.$transaction(async (tx) => {
        await tx.attendanceCode.updateMany({
          where: { sessionId: session.id, isActive: true },
          data: { isActive: false, revokedAt: now },
        });

        await tx.classSession.update({
          where: { id: session.id },
          data: {
            status: SessionStatus.VERIFICATION_OPEN,
            startedAt: session.startedAt ?? now,
          },
        });

        return tx.attendanceCode.create({
          data: {
            sessionId: session.id,
            facultyId,
            codeHash,
            issuedAt: now,
            expiresAt,
            isActive: true,
          },
        });
      });

      // Notify enrolled students that code window is open (NEVER include the code!)
      const enrollments = await prisma.enrollment.findMany({
        where: { subjectId: session.subjectId, isActive: true, student: { sectionId: session.sectionId } },
        select: { student: { select: { userId: true } } },
      });

      await notifyMultipleUsers(
        enrollments.map((e) => e.student.userId),
        {
          category: 'CODE_AVAILABLE',
          title: `Attendance Open: ${session.subject.code}`,
          message: `Faculty opened the ${validitySeconds}-second attendance verification window for ${session.subject.name}.`,
          metadata: { sessionId: session.id, expiresAt: expiresAt.toISOString() },
        }
      );

      await logAudit({
        userId: req.user!.userId,
        action: 'ATTENDANCE_CODE_GENERATED',
        entityType: 'AttendanceCode',
        entityId: createdCode.id,
        ipAddress: req.ip,
        details: { sessionId: session.id, expiresAt: expiresAt.toISOString() }, // NEVER log rawCode!
        terminalLevel: 'INFO',
        terminalMessage: `6-char dynamic token generated for ${session.subject.code} (TTL ${validitySeconds}s)`,
      });

      invalidateApprovalCenterCache(session.id);

      emitSessionEvent(session.id, 'session:code_rotated', {
        sessionId: session.id,
        codeId: createdCode.id,
        issuedAt: createdCode.issuedAt,
        expiresAt: createdCode.expiresAt,
        validitySeconds,
      });

      res.json({
        success: true,
        data: {
          codeId: createdCode.id,
          sessionId: session.id,
          code: rawCode, // Only returned in response to generating Faculty/Admin
          issuedAt: createdCode.issuedAt,
          expiresAt: createdCode.expiresAt,
          validitySeconds,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

const entryScanSchema = z.object({
  studentId: z.string().optional(),
  usn: z.string().optional(),
  barcodeToken: z.string().optional(),
  method: z.nativeEnum(VerificationMethod).default(VerificationMethod.BARCODE_SCAN),
  wifiSsid: z.string().optional(),
  bleRssi: z.number().optional(),
});

/**
 * POST /api/sessions/:id/entry-scan
 * Supporting physical presence evidence (College ID barcode, Classroom QR, Campus Wi-Fi, BLE beacon).
 */
router.post('/:id/entry-scan', requireAuth, async (req, res, next) => {
  try {
    const body = entryScanSchema.parse(req.body);
    const session = await prisma.classSession.findUnique({ where: { id: String(req.params.id) } });
    if (!session) throw new AppError(404, 'Session not found', 'NOT_FOUND');

    let targetStudentId = req.user!.studentId;
    if (req.user!.role === RoleName.FACULTY || req.user!.role === RoleName.ADMIN) {
      if (body.studentId) {
        targetStudentId = body.studentId;
      } else if (body.usn || body.barcodeToken) {
        const st = await prisma.student.findFirst({
          where: {
            OR: [
              ...(body.usn ? [{ usn: body.usn.toUpperCase() }] : []),
              ...(body.barcodeToken ? [{ barcodeToken: body.barcodeToken }] : []),
            ],
          },
        });
        targetStudentId = st?.id ?? null;
      }
    }

    if (!targetStudentId) {
      throw new AppError(400, 'Target student could not be resolved', 'STUDENT_NOT_FOUND');
    }

    const entryLog = await prisma.attendanceEntryLog.create({
      data: {
        sessionId: session.id,
        studentId: targetStudentId,
        method: body.method,
        ipAddress: req.ip ?? null,
        wifiSsid: body.wifiSsid ?? null,
        bleRssi: body.bleRssi ?? null,
        evidenceData: {
          barcodeToken: body.barcodeToken ?? null,
          recordedByRole: req.user!.role,
        },
      },
    });

    await prisma.verificationLog.create({
      data: {
        sessionId: session.id,
        studentId: targetStudentId,
        method: body.method,
        outcome: 'RECORDED',
        ipAddress: req.ip ?? null,
        details: { wifiSsid: body.wifiSsid, bleRssi: body.bleRssi },
      },
    });

    emitSessionEvent(session.id, 'session:entry_logged', {
      sessionId: session.id,
      studentId: targetStudentId,
      method: body.method,
    });

    res.status(201).json({ success: true, data: entryLog });
  } catch (err) {
    next(err);
  }
});

const submitCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .length(6, 'Attendance code must be exactly 6 characters')
    .regex(/^[A-Za-z0-9]{6}$/, 'Only A-Z and 0-9 are allowed'),
  deviceFingerprint: z.string().min(4).max(128).default('web-default-device'),
  wifiSsid: z.string().optional(),
  bleBeaconId: z.string().optional(),
});

/**
 * POST /api/sessions/:id/submit-code
 * Student submits the 6-character code within 90s.
 * Creates a PENDING request ONLY (never auto-marks PRESENT).
 */
router.post(
  '/:id/submit-code',
  requireAuth,
  requireRole(RoleName.STUDENT),
  codeSubmitLimiter,
  async (req, res, next) => {
    try {
      const body = submitCodeSchema.parse(req.body);
      const studentId = req.user!.studentId;
      if (!studentId) throw new AppError(403, 'Student profile missing', 'FORBIDDEN');

      const student = await prisma.student.findUnique({
        where: { id: studentId },
        include: { user: true, devices: true },
      });
      if (!student) throw new AppError(404, 'Student not found', 'NOT_FOUND');

      const session = await prisma.classSession.findUnique({
        where: { id: String(req.params.id) },
        include: { subject: true, section: true },
      });
      if (!session) throw new AppError(404, 'Class session not found', 'NOT_FOUND');

      if (session.status !== SessionStatus.VERIFICATION_OPEN) {
        throw new AppError(400, 'Attendance verification is not currently open for this session', 'WINDOW_CLOSED');
      }

      if (student.sectionId !== session.sectionId) {
        throw new AppError(403, 'You are not registered in this class section', 'NOT_ENROLLED');
      }

      await prisma.enrollment.upsert({
        where: { studentId_subjectId: { studentId, subjectId: session.subjectId } },
        update: { isActive: true },
        create: { studentId, subjectId: session.subjectId, isActive: true },
      });

      // Duplicate submission protection
      const existingReq = await prisma.attendanceRequest.findUnique({
        where: { sessionId_studentId: { sessionId: session.id, studentId } },
      });
      if (existingReq) {
        throw new AppError(
          409,
          `Attendance submission already recorded (${existingReq.status})`,
          'DUPLICATE_SUBMISSION'
        );
      }

      // Fetch latest code issued for session
      const latestCode = await prisma.attendanceCode.findFirst({
        where: { sessionId: session.id },
        orderBy: { issuedAt: 'desc' },
      });

      if (!latestCode) {
        throw new AppError(400, 'No attendance code has been generated for this session', 'NO_CODE');
      }

      const now = new Date();
      if (!latestCode.isActive || now > latestCode.expiresAt) {
        await prisma.verificationLog.create({
          data: {
            sessionId: session.id,
            studentId,
            method: VerificationMethod.DYNAMIC_CODE,
            outcome: 'REJECTED_EXPIRED',
            deviceFingerprint: body.deviceFingerprint,
            ipAddress: req.ip ?? null,
          },
        });
        throw new AppError(410, 'This attendance code has expired. Wait for faculty to regenerate.', 'CODE_EXPIRED');
      }

      const matches = verifyAttendanceCodeHash(body.code, session.id, latestCode.codeHash);
      if (!matches) {
        await prisma.verificationLog.create({
          data: {
            sessionId: session.id,
            studentId,
            method: VerificationMethod.DYNAMIC_CODE,
            outcome: 'REJECTED_INVALID_CODE',
            deviceFingerprint: body.deviceFingerprint,
            ipAddress: req.ip ?? null,
          },
        });
        throw new AppError(400, 'Invalid 6-character attendance code', 'INVALID_CODE');
      }

      // Anti-proxy context gathering
      const policy = await prisma.attendancePolicy.findFirst({
        where: { OR: [{ departmentId: session.subject.departmentId }, { departmentId: null }] },
        orderBy: { departmentId: 'desc' },
      });

      const ipAddress = req.ip || '127.0.0.1';
      const subnetPrefix = extractSubnetPrefix(ipAddress);
      const allowedSubnets = (policy?.allowedWifiSubnets as string[] | null) ?? ['10.20.', '192.168.', '127.0.', '::1', 'localhost'];
      const networkVerified =
        allowedSubnets.some((prefix) => ipAddress.includes(prefix) || subnetPrefix.startsWith(prefix)) ||
        (!!body.wifiSsid && body.wifiSsid === session.wifiSsidExpected);

      // Device binding check
      let activeDevice = student.devices.find(
        (d) => d.deviceFingerprint === body.deviceFingerprint && d.status === DeviceStatus.ACTIVE
      );
      // Auto-register first device if student has zero devices yet
      if (!activeDevice && student.devices.length === 0) {
        activeDevice = await prisma.studentDevice.create({
          data: {
            studentId: student.id,
            deviceFingerprint: body.deviceFingerprint,
            deviceLabel: 'Registered Student Browser/Device',
            platform: 'Web/Mobile',
            status: DeviceStatus.ACTIVE,
            isPrimary: true,
            lastSeenIp: ipAddress,
          },
        });
      }
      const deviceVerified = Boolean(activeDevice);

      const sharedDeviceAccounts = await prisma.studentDevice.count({
        where: { deviceFingerprint: body.deviceFingerprint },
      });
      const sharedSessionRequests = await prisma.attendanceRequest.count({
        where: { sessionId: session.id, deviceFingerprint: body.deviceFingerprint },
      });
      const sharedDeviceStudentCount = Math.max(sharedDeviceAccounts, sharedSessionRequests + 1);

      const sameIpSubmissionsInSession = await prisma.attendanceRequest.count({
        where: { sessionId: session.id, ipAddress },
      });

      const entryLogs = await prisma.attendanceEntryLog.findMany({
        where: { sessionId: session.id, studentId },
        orderBy: { recordedAt: 'desc' },
      });
      const hasEntryBarcode = entryLogs.length > 0;
      const entryLogSubnetMismatch =
        entryLogs.length > 0 &&
        entryLogs[0].ipAddress !== null &&
        extractSubnetPrefix(entryLogs[0].ipAddress) !== subnetPrefix;

      const priorConfirmedIncidentsInSubject = await prisma.attendanceIncident.count({
        where: {
          studentId,
          subjectId: session.subjectId,
          status: IncidentStatus.CONFIRMED_PROXY,
        },
      });

      const secondsSinceCodeIssued = (now.getTime() - latestCode.issuedAt.getTime()) / 1000;

      const anomalyInput = {
        sessionId: session.id,
        studentId,
        studentUsn: student.usn,
        deviceFingerprint: body.deviceFingerprint,
        ipAddress,
        subnetPrefix,
        secondsSinceCodeIssued,
        hasEntryBarcode,
        barcodeRequired: session.barcodeRequired,
        networkVerified,
        deviceVerified,
        sharedDeviceStudentCount,
        sameIpSubmissionsInSession: sameIpSubmissionsInSession + 1,
        entryLogSubnetMismatch,
        priorConfirmedIncidentsInSubject,
      };

      const evaluation = await evaluateSubmissionAnomaly(anomalyInput);

      const createdRequest = await prisma.$transaction(async (tx) => {
        await tx.attendanceCode.update({
          where: { id: latestCode.id },
          data: { usageCount: { increment: 1 } },
        });

        const reqRow = await tx.attendanceRequest.create({
          data: {
            sessionId: session.id,
            studentId,
            codeId: latestCode.id,
            status: RequestStatus.PENDING,
            submittedAt: now,
            deviceFingerprint: body.deviceFingerprint,
            deviceVerified,
            entryBarcodeOk: hasEntryBarcode,
            networkVerified,
            ipAddress,
            subnetPrefix,
            riskScore: evaluation.riskScore,
            riskReasons: evaluation.reasons,
          },
        });

        await tx.verificationLog.create({
          data: {
            sessionId: session.id,
            studentId,
            method: VerificationMethod.DYNAMIC_CODE,
            outcome: 'CODE_VERIFIED_PENDING_FACULTY',
            deviceFingerprint: body.deviceFingerprint,
            ipAddress,
            details: { riskScore: evaluation.riskScore, mlSource: evaluation.mlSource },
          },
        });

        return reqRow;
      });

      await persistProxyAlertIfFlagged(anomalyInput, evaluation);

      await createNotification({
        userId: student.userId,
        category: 'SUBMISSION_PENDING',
        title: `Code Verified — Awaiting Approval (${session.subject.code})`,
        message: `Your attendance code for ${session.subject.name} was accepted. Waiting for faculty physical presence approval.`,
        metadata: { sessionId: session.id, requestId: createdRequest.id },
      });

      emitSessionEvent(session.id, 'session:submission_new', {
        sessionId: session.id,
        studentId,
        usn: student.usn,
        fullName: student.user.fullName,
        request: createdRequest,
      });

      emitTerminalLog({
        level: evaluation.flagged ? 'WARN' : 'OK',
        source: 'CODE_VERIFY',
        message: `${student.usn} submitted valid token -> PENDING approval (risk ${(evaluation.riskScore * 100).toFixed(0)}%)`,
      });

      res.status(201).json({
        success: true,
        data: {
          requestId: createdRequest.id,
          status: createdRequest.status,
          submittedAt: createdRequest.submittedAt,
          subject: session.subject,
          section: session.section,
          message: 'Code accepted! Status is PENDING until faculty verifies classroom presence.',
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

const gpsAttendanceSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  accuracy: z.number().min(0),
  timestamp: z.number().optional(),
});

/**
 * POST /api/sessions/:id/gps-attendance
 * Student submits GPS coordinates. Backend validates geofence, accuracy, enrollment, and marks PRESENT directly.
 */
router.post(
  '/:id/gps-attendance',
  requireAuth,
  requireRole(RoleName.STUDENT),
  gpsSubmitLimiter,
  async (req, res, next) => {
    try {
      const body = gpsAttendanceSchema.parse(req.body);
      const studentId = req.user!.studentId;
      if (!studentId) throw new AppError(404, 'Student profile not found', 'STUDENT_NOT_FOUND');

      const session = await prisma.classSession.findUnique({
        where: { id: String(req.params.id) },
        include: {
          subject: true,
          section: true,
          classroom: true,
        },
      });
      if (!session) throw new AppError(404, 'Class session not found', 'NOT_FOUND');

      if (session.attendanceMethod !== VerificationMethod.GPS) {
        throw new AppError(
          400,
          'GPS attendance is not enabled for this class session.',
          'INVALID_ATTENDANCE_METHOD'
        );
      }

      if (session.status === SessionStatus.FINALIZED || session.status === SessionStatus.CANCELLED) {
        throw new AppError(400, 'Attendance session has already ended.', 'SESSION_ENDED');
      }

      const now = new Date();
      if (now > session.scheduledEnd) {
        throw new AppError(400, 'Attendance session has expired.', 'SESSION_EXPIRED');
      }

      if (session.gpsLatitude === null || session.gpsLongitude === null) {
        throw new AppError(400, 'Classroom GPS coordinates are not configured for this session.', 'NO_GEOFENCE');
      }

      const student = await prisma.student.findUnique({
        where: { id: studentId },
        include: {
          user: { select: { id: true, fullName: true, isActive: true } },
          enrollments: { where: { subjectId: session.subjectId, isActive: true } },
        },
      });

      if (!student || !student.user.isActive) {
        throw new AppError(403, 'Student account is inactive.', 'INACTIVE_STUDENT');
      }
      if (student.sectionId !== session.sectionId) {
        throw new AppError(403, 'You do not belong to this class section.', 'WRONG_SECTION');
      }
      if (student.enrollments.length === 0) {
        throw new AppError(403, 'You are not enrolled in this subject.', 'NOT_ENROLLED');
      }

      const maxAccuracy = session.maxGpsAccuracyMeters ?? 30;
      const distanceMeters = haversineDistanceMeters(
        body.latitude,
        body.longitude,
        session.gpsLatitude,
        session.gpsLongitude
      );
      const allowedRadius = session.gpsRadiusMeters ?? 30;

      if (body.accuracy <= 0 || body.accuracy > maxAccuracy) {
        await prisma.verificationLog.create({
          data: {
            sessionId: session.id,
            studentId: student.id,
            method: VerificationMethod.GPS,
            outcome: 'POOR_ACCURACY',
            ipAddress: req.ip ?? null,
            details: {
              latitude: body.latitude,
              longitude: body.longitude,
              distanceMeters,
              allowedRadiusMeters: allowedRadius,
              accuracyMeters: Number(body.accuracy.toFixed(1)),
              maxAccuracyMeters: maxAccuracy,
            },
          },
        });
        return res.status(400).json({
          success: false,
          error: {
            code: 'POOR_GPS_ACCURACY',
            message: 'Unable to verify your location accurately. Please try again.',
            details: {
              latitude: body.latitude,
              longitude: body.longitude,
              distanceMeters,
              allowedRadiusMeters: allowedRadius,
              accuracyMeters: Number(body.accuracy.toFixed(1)),
              maxAccuracyMeters: maxAccuracy,
            },
          },
        });
      }

      // Account for physical indoor GPS chip uncertainty (student up to 20m + teacher anchor 10m)
      // while keeping the displayed geofence limit exact (10m/15m/20m/30m).
      const effectiveRadius = allowedRadius + Math.min(body.accuracy, 20) + 10;

      if (distanceMeters > effectiveRadius) {
        await prisma.verificationLog.create({
          data: {
            sessionId: session.id,
            studentId: student.id,
            method: VerificationMethod.GPS,
            outcome: 'OUTSIDE_GEOFENCE',
            ipAddress: req.ip ?? null,
            details: {
              latitude: body.latitude,
              longitude: body.longitude,
              distanceMeters,
              allowedRadiusMeters: allowedRadius,
              accuracyMeters: Number(body.accuracy.toFixed(1)),
            },
          },
        });
        return res.status(400).json({
          success: false,
          error: {
            code: 'OUTSIDE_GEOFENCE',
            message: 'You are outside the permitted classroom attendance area.',
            details: {
              latitude: body.latitude,
              longitude: body.longitude,
              distanceMeters,
              allowedRadiusMeters: allowedRadius,
              accuracyMeters: Number(body.accuracy.toFixed(1)),
            },
          },
        });
      }

      const spoofing = evaluateGpsSpoofingIndicators({
        latitude: body.latitude,
        longitude: body.longitude,
        accuracy: body.accuracy,
        timestampMs: body.timestamp,
        nowMs: now.getTime(),
      });

      const verificationMeta = {
        latitude: body.latitude,
        longitude: body.longitude,
        distanceMeters,
        accuracyMeters: Number(body.accuracy.toFixed(2)),
        allowedRadiusMeters: allowedRadius,
        clientTimestamp: body.timestamp ?? null,
        spoofingIndicators: spoofing.indicators,
      };

      try {
        await prisma.$transaction(async (tx) => {
          const existingRecord = await tx.attendanceRecord.findUnique({
            where: { sessionId_studentId: { sessionId: session.id, studentId: student.id } },
          });
          if (existingRecord) {
            throw new AppError(
              409,
              'Attendance already marked for this session.',
              'DUPLICATE_ATTENDANCE'
            );
          }

          await tx.attendanceRecord.create({
            data: {
              sessionId: session.id,
              studentId: student.id,
              status: AttendanceStatus.PRESENT,
              method: VerificationMethod.GPS,
              markedAt: now,
              remarks: `Auto-verified via GPS geofence (${distanceMeters}m)`,
              verificationMeta,
            },
          });

          await tx.attendanceEntryLog.create({
            data: {
              sessionId: session.id,
              studentId: student.id,
              method: VerificationMethod.GPS,
              ipAddress: req.ip ?? null,
              evidenceData: verificationMeta,
            },
          });

          await tx.verificationLog.create({
            data: {
              sessionId: session.id,
              studentId: student.id,
              method: VerificationMethod.GPS,
              outcome: 'PRESENT',
              ipAddress: req.ip ?? null,
              details: verificationMeta,
            },
          });
        });
      } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
          throw new AppError(409, 'Attendance already marked for this session.', 'DUPLICATE_ATTENDANCE');
        }
        throw err;
      }

      invalidateApprovalCenterCache(session.id);

      await logAudit({
        userId: req.user!.userId,
        action: 'GPS_ATTENDANCE_MARKED',
        entityType: 'AttendanceRecord',
        entityId: `${session.id}:${student.id}`,
        ipAddress: req.ip,
        details: verificationMeta,
        terminalLevel: 'OK',
        terminalMessage: `${student.usn} auto-marked PRESENT via GPS (${distanceMeters}m, ±${Math.round(body.accuracy)}m)`,
      });

      emitSessionEvent(session.id, 'session:student_reviewed', {
        sessionId: session.id,
        studentId: student.id,
        method: 'GPS',
        status: 'PRESENT',
      });

      res.status(201).json({
        success: true,
        data: {
          studentName: student.user.fullName,
          usn: student.usn,
          subjectCode: session.subject.code,
          subjectName: session.subject.name,
          date: now.toISOString().slice(0, 10),
          time: now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          markedAt: now.toISOString(),
          method: 'GPS',
          status: 'PRESENT',
          latitude: body.latitude,
          longitude: body.longitude,
          distanceMeters,
          accuracyMeters: body.accuracy,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

const barcodeScanSchema = z.object({
  barcode: z.string().trim().min(1, 'Barcode value is required').max(128),
});

/**
 * POST /api/sessions/:id/barcode-scan
 * Faculty scans a student's physical College ID barcode to mark PRESENT immediately.
 */
router.post(
  '/:id/barcode-scan',
  requireAuth,
  requireRole(RoleName.FACULTY, RoleName.ADMIN),
  async (req, res, next) => {
    try {
      const body = barcodeScanSchema.parse(req.body);
      const session = await prisma.classSession.findUnique({
        where: { id: String(req.params.id) },
        include: { subject: true, section: true },
      });
      if (!session) throw new AppError(404, 'Class session not found', 'NOT_FOUND');

      const facultyId = req.user!.facultyId ?? session.facultyId;
      if (req.user!.role === RoleName.FACULTY && session.facultyId !== facultyId) {
        throw new AppError(403, 'You are not authorized to scan for this class session.', 'FORBIDDEN');
      }

      if (session.status === SessionStatus.FINALIZED || session.status === SessionStatus.CANCELLED) {
        throw new AppError(400, 'Cannot scan barcodes for a finalized or cancelled session.', 'SESSION_ENDED');
      }

      const now = new Date();
      if (now > session.scheduledEnd) {
        throw new AppError(400, 'Attendance session has expired.', 'SESSION_EXPIRED');
      }

      const cleanBarcode = body.barcode.replace(/[\r\n\t]+/g, '').trim();
      const upperBarcode = cleanBarcode.toUpperCase();
      const usnMatch = upperBarcode.match(/\b[1-4][A-Z]{2}\d{2}[A-Z]{2,4}\d{3}\b/);
      const extractedUsn = usnMatch ? usnMatch[0] : null;

      const student = await prisma.student.findFirst({
        where: {
          OR: [
            { barcodeToken: { equals: cleanBarcode, mode: 'insensitive' } },
            { usn: { equals: upperBarcode, mode: 'insensitive' } },
            ...(extractedUsn ? [{ usn: { equals: extractedUsn, mode: 'insensitive' as const } }] : []),
          ],
        },
        include: {
          user: { select: { id: true, fullName: true, isActive: true } },
          enrollments: { where: { subjectId: session.subjectId, isActive: true } },
        },
      });

      if (!student) {
        throw new AppError(404, 'Unregistered or invalid college ID barcode.', 'UNREGISTERED_BARCODE');
      }
      if (!student.user.isActive) {
        throw new AppError(403, 'Student account is inactive.', 'INACTIVE_STUDENT');
      }
      if (student.sectionId !== session.sectionId) {
        throw new AppError(400, 'Student does not belong to this class section.', 'WRONG_SECTION');
      }
      if (student.enrollments.length === 0) {
        throw new AppError(400, 'Student is not enrolled in this subject.', 'NOT_ENROLLED');
      }

      const verificationMeta = {
        barcodeToken: cleanBarcode,
        scannedByUserId: req.user!.userId,
      };

      try {
        await prisma.$transaction(async (tx) => {
          const existingRecord = await tx.attendanceRecord.findUnique({
            where: { sessionId_studentId: { sessionId: session.id, studentId: student.id } },
          });
          if (existingRecord) {
            throw new AppError(
              409,
              'Attendance already marked for this session.',
              'DUPLICATE_ATTENDANCE'
            );
          }

          await tx.attendanceRecord.create({
            data: {
              sessionId: session.id,
              studentId: student.id,
              status: AttendanceStatus.PRESENT,
              method: VerificationMethod.BARCODE_SCAN,
              finalizedByFacultyId: facultyId,
              markedAt: now,
              remarks: 'Verified via College ID barcode scan',
              verificationMeta,
            },
          });

          await tx.attendanceEntryLog.create({
            data: {
              sessionId: session.id,
              studentId: student.id,
              method: VerificationMethod.BARCODE_SCAN,
              ipAddress: req.ip ?? null,
              evidenceData: verificationMeta,
            },
          });

          await tx.verificationLog.create({
            data: {
              sessionId: session.id,
              studentId: student.id,
              method: VerificationMethod.BARCODE_SCAN,
              outcome: 'PRESENT',
              ipAddress: req.ip ?? null,
              details: verificationMeta,
            },
          });
        });
      } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
          throw new AppError(409, 'Attendance already marked for this session.', 'DUPLICATE_ATTENDANCE');
        }
        throw err;
      }

      invalidateApprovalCenterCache(session.id);

      await logAudit({
        userId: req.user!.userId,
        action: 'BARCODE_ATTENDANCE_MARKED',
        entityType: 'AttendanceRecord',
        entityId: `${session.id}:${student.id}`,
        ipAddress: req.ip,
        details: verificationMeta,
        terminalLevel: 'OK',
        terminalMessage: `${student.usn} marked PRESENT via College ID Barcode (${session.subject.code})`,
      });

      emitSessionEvent(session.id, 'session:student_reviewed', {
        sessionId: session.id,
        studentId: student.id,
        method: 'BARCODE',
        status: 'PRESENT',
      });

      res.status(201).json({
        success: true,
        data: {
          studentId: student.id,
          studentName: student.user.fullName,
          usn: student.usn,
          subjectCode: session.subject.code,
          subjectName: session.subject.name,
          time: now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          markedAt: now.toISOString(),
          method: 'BARCODE',
          status: 'PRESENT',
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

const approvalCenterCache = new Map<string, { data: any; time: number }>();

export function invalidateApprovalCenterCache(sessionId: string) {
  approvalCenterCache.delete(sessionId);
}

/**
 * GET /api/sessions/:id/approval-center
 * Complete Live Attendance Approval Center payload for Faculty / Dept Admin / Admin.
 */
router.get(
  '/:id/approval-center',
  requireAuth,
  requireRole(RoleName.FACULTY, RoleName.ADMIN, RoleName.DEPT_ADMIN),
  async (req, res, next) => {
    try {
      const sessionId = String(req.params.id);

      const session = await prisma.classSession.findUnique({
        where: { id: sessionId },
        include: {
          subject: true,
          section: true,
          classroom: true,
          faculty: { include: { user: { select: { fullName: true } } } },
          codes: {
            where: { isActive: true, expiresAt: { gt: new Date() } },
            select: { id: true, issuedAt: true, expiresAt: true, usageCount: true },
            take: 1,
          },
        },
      });

      if (!session) throw new AppError(404, 'Session not found', 'NOT_FOUND');

      const [sectionStudents, requests, records, entryLogs, proxyAlerts, priorIncidents, gpsLogs] = await Promise.all([
        prisma.student.findMany({
          where: { sectionId: session.sectionId },
          include: {
            user: { select: { id: true, fullName: true, email: true } },
            devices: { where: { status: DeviceStatus.ACTIVE } },
          },
          orderBy: { usn: 'asc' },
        }),
        prisma.attendanceRequest.findMany({ where: { sessionId: session.id } }),
        prisma.attendanceRecord.findMany({ where: { sessionId: session.id } }),
        prisma.attendanceEntryLog.findMany({ where: { sessionId: session.id } }),
        prisma.proxyAlert.findMany({ where: { sessionId: session.id }, orderBy: { createdAt: 'desc' } }),
        prisma.attendanceIncident.findMany({
          where: {
            subjectId: session.subjectId,
            status: IncidentStatus.CONFIRMED_PROXY,
            sessionId: { not: session.id },
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.verificationLog.findMany({
          where: { sessionId: session.id, method: VerificationMethod.GPS },
          orderBy: { createdAt: 'desc' },
        }),
      ]);

      const gpsLogMap = new Map<string, (typeof gpsLogs)[number]>();
      for (const gl of gpsLogs) {
        if (!gpsLogMap.has(gl.studentId)) gpsLogMap.set(gl.studentId, gl);
      }

      const reqMap = new Map(requests.map((r) => [r.studentId, r]));
      const recMap = new Map(records.map((r) => [r.studentId, r]));
      const entryMap = new Map<string, typeof entryLogs>();
      for (const e of entryLogs) {
        const arr = entryMap.get(e.studentId) ?? [];
        arr.push(e);
        entryMap.set(e.studentId, arr);
      }
      const alertMap = new Map<string, typeof proxyAlerts>();
      for (const a of proxyAlerts) {
        const arr = alertMap.get(a.studentId) ?? [];
        arr.push(a);
        alertMap.set(a.studentId, arr);
      }
      const priorMap = new Map<string, number>();
      for (const inc of priorIncidents) {
        priorMap.set(inc.studentId, (priorMap.get(inc.studentId) ?? 0) + 1);
      }

      const roster = sectionStudents.map((st) => {
        const reqRow = reqMap.get(st.id) ?? null;
        const recRow = recMap.get(st.id) ?? null;
        const entries = entryMap.get(st.id) ?? [];
        const alerts = alertMap.get(st.id) ?? [];
        const priorConfirmedIncidents = priorMap.get(st.id) ?? 0;

        let displayStatus: 'APPROVED' | 'REJECTED' | 'PENDING' | 'ABSENT' | 'NOT_SUBMITTED' = 'NOT_SUBMITTED';
        if (recRow?.status === AttendanceStatus.PRESENT) displayStatus = 'APPROVED';
        else if (reqRow?.status === RequestStatus.APPROVED) displayStatus = 'APPROVED';
        else if (reqRow?.status === RequestStatus.REJECTED) displayStatus = 'REJECTED';
        else if (reqRow?.status === RequestStatus.PENDING) displayStatus = 'PENDING';
        else if (recRow?.status === AttendanceStatus.ABSENT) displayStatus = 'ABSENT';

        return {
          studentId: st.id,
          usn: st.usn,
          fullName: st.user.fullName,
          email: st.user.email,
          barcodeToken: st.barcodeToken,
          registeredDevicesCount: st.devices.length,
          submission: reqRow,
          finalRecord: recRow,
          latestGpsLog: gpsLogMap.get(st.id) ?? null,
          entryLogs: entries,
          alerts,
          priorConfirmedIncidents,
          requiresEnhancedVerification: priorConfirmedIncidents > 0,
          displayStatus,
        };
      });

      const stats = {
        totalEnrolled: roster.length,
        submitted: requests.length,
        awaitingApproval: roster.filter((r) => r.displayStatus === 'PENDING').length,
        approved: roster.filter((r) => r.displayStatus === 'APPROVED').length,
        rejected: roster.filter((r) => r.displayStatus === 'REJECTED').length,
        neverSubmitted: roster.filter((r) => !r.submission).length,
        priorConfirmedIncidents: roster.filter((r) => r.priorConfirmedIncidents > 0).length,
        openAlerts: proxyAlerts.filter((a) => !a.isResolved).length,
      };

      const approvalData = {
        session: {
          ...session,
          activeCodeMeta: session.codes[0] ?? null,
          codes: undefined,
        },
        stats,
        roster,
        proxyAlerts,
      };

      approvalCenterCache.set(sessionId, { data: approvalData, time: Date.now() });

      res.json({
        success: true,
        data: approvalData,
      });
    } catch (err) {
      next(err);
    }
  }
);

const singleReviewSchema = z.object({
  studentId: z.string().min(1),
  decision: z.enum(['APPROVE', 'REJECT']),
  reason: z.string().optional(),
  flagSuspectedProxy: z.boolean().optional().default(false),
});

router.post(
  '/:id/review',
  requireAuth,
  requireRole(RoleName.FACULTY, RoleName.ADMIN),
  async (req, res, next) => {
    try {
      const body = singleReviewSchema.parse(req.body);
      const session = await prisma.classSession.findUnique({
        where: { id: String(req.params.id) },
        include: { subject: true },
      });
      if (!session) throw new AppError(404, 'Session not found', 'NOT_FOUND');

      const facultyId = req.user!.facultyId ?? session.facultyId;
      if (req.user!.role === RoleName.FACULTY && session.facultyId !== facultyId) {
        throw new AppError(403, 'Not authorized for this class session', 'FORBIDDEN');
      }

      if (body.decision === 'REJECT' && (!body.reason || body.reason.trim().length < 3)) {
        throw new AppError(400, 'Rejection reason is required', 'REASON_REQUIRED');
      }

      const student = await prisma.student.findUnique({
        where: { id: body.studentId },
        include: { user: true },
      });
      if (!student) throw new AppError(404, 'Student not found', 'NOT_FOUND');

      const now = new Date();
      await prisma.$transaction(async (tx) => {
        const existingReq = await tx.attendanceRequest.findUnique({
          where: { sessionId_studentId: { sessionId: session.id, studentId: student.id } },
        });

        if (existingReq) {
          await tx.attendanceRequest.update({
            where: { id: existingReq.id },
            data: {
              status: body.decision === 'APPROVE' ? RequestStatus.APPROVED : RequestStatus.REJECTED,
              reviewedByFacultyId: facultyId,
              reviewedAt: now,
              rejectionReason: body.decision === 'REJECT' ? body.reason : null,
            },
          });
        }

        await tx.attendanceRecord.upsert({
          where: { sessionId_studentId: { sessionId: session.id, studentId: student.id } },
          update: {
            status: body.decision === 'APPROVE' ? AttendanceStatus.PRESENT : AttendanceStatus.ABSENT,
            finalizedByFacultyId: facultyId,
            markedAt: now,
            remarks: body.decision === 'REJECT' ? body.reason : 'Verified physically in class',
          },
          create: {
            sessionId: session.id,
            studentId: student.id,
            status: body.decision === 'APPROVE' ? AttendanceStatus.PRESENT : AttendanceStatus.ABSENT,
            finalizedByFacultyId: facultyId,
            markedAt: now,
            remarks: body.decision === 'REJECT' ? body.reason : 'Verified physically in class',
          },
        });

        if (body.decision === 'REJECT') {
          const incident = await createOrUpdateRejectionIncident({
            tx,
            sessionId: session.id,
            studentId: student.id,
            subjectId: session.subjectId,
            facultyId,
            reason: body.reason!,
            evidenceSummary: {
              rejectedFromRequest: Boolean(existingReq),
              riskScore: existingReq?.riskScore ?? 0,
              riskReasons: existingReq?.riskReasons ?? [],
            },
          });

          if (body.flagSuspectedProxy) {
            await tx.attendanceIncident.update({
              where: { id: incident.id },
              data: { status: IncidentStatus.SUSPECTED_PROXY },
            });
          }
        }
      });

      await createNotification({
        userId: student.userId,
        category: body.decision === 'APPROVE' ? 'ATTENDANCE_APPROVED' : 'ATTENDANCE_REJECTED',
        title:
          body.decision === 'APPROVE'
            ? `Attendance Approved: ${session.subject.code}`
            : `Attendance Rejected: ${session.subject.code}`,
        message:
          body.decision === 'APPROVE'
            ? `Your attendance for ${session.subject.name} has been approved (PRESENT).`
            : `Your request for ${session.subject.name} was rejected: ${body.reason}. You may submit an appeal.`,
        metadata: { sessionId: session.id, decision: body.decision },
      });

      await logAudit({
        userId: req.user!.userId,
        action: body.decision === 'APPROVE' ? 'ATTENDANCE_APPROVED' : 'ATTENDANCE_REJECTED',
        entityType: 'AttendanceRecord',
        entityId: `${session.id}:${student.id}`,
        ipAddress: req.ip,
        terminalLevel: body.decision === 'APPROVE' ? 'OK' : 'WARN',
        terminalMessage: `${student.usn} -> ${body.decision === 'APPROVE' ? 'PRESENT' : 'REJECTED'} (${session.subject.code})`,
      });

      invalidateApprovalCenterCache(session.id);

      emitSessionEvent(session.id, 'session:student_reviewed', {
        sessionId: session.id,
        studentId: student.id,
        decision: body.decision,
      });

      res.json({ success: true, data: { studentId: student.id, decision: body.decision } });
    } catch (err) {
      next(err);
    }
  }
);

const bulkReviewSchema = z.object({
  studentIds: z.array(z.string().min(1)).min(1),
  decision: z.enum(['APPROVE', 'REJECT']),
  reason: z.string().optional(),
});

router.post(
  '/:id/bulk-review',
  requireAuth,
  requireRole(RoleName.FACULTY, RoleName.ADMIN),
  async (req, res, next) => {
    try {
      const body = bulkReviewSchema.parse(req.body);
      const session = await prisma.classSession.findUnique({
        where: { id: String(req.params.id) },
        include: { subject: true },
      });
      if (!session) throw new AppError(404, 'Session not found', 'NOT_FOUND');

      const facultyId = req.user!.facultyId ?? session.facultyId;
      if (body.decision === 'REJECT' && (!body.reason || body.reason.trim().length < 3)) {
        throw new AppError(400, 'Bulk rejection requires a reason', 'REASON_REQUIRED');
      }

      const now = new Date();
      await prisma.$transaction(async (tx) => {
        for (const studentId of body.studentIds) {
          await tx.attendanceRequest.updateMany({
            where: { sessionId: session.id, studentId },
            data: {
              status: body.decision === 'APPROVE' ? RequestStatus.APPROVED : RequestStatus.REJECTED,
              reviewedByFacultyId: facultyId,
              reviewedAt: now,
              rejectionReason: body.decision === 'REJECT' ? body.reason : null,
            },
          });

          await tx.attendanceRecord.upsert({
            where: { sessionId_studentId: { sessionId: session.id, studentId } },
            update: {
              status: body.decision === 'APPROVE' ? AttendanceStatus.PRESENT : AttendanceStatus.ABSENT,
              finalizedByFacultyId: facultyId,
              markedAt: now,
              remarks: body.decision === 'REJECT' ? body.reason : 'Bulk approved by faculty',
            },
            create: {
              sessionId: session.id,
              studentId,
              status: body.decision === 'APPROVE' ? AttendanceStatus.PRESENT : AttendanceStatus.ABSENT,
              finalizedByFacultyId: facultyId,
              markedAt: now,
              remarks: body.decision === 'REJECT' ? body.reason : 'Bulk approved by faculty',
            },
          });

          if (body.decision === 'REJECT') {
            await createOrUpdateRejectionIncident({
              tx,
              sessionId: session.id,
              studentId,
              subjectId: session.subjectId,
              facultyId,
              reason: body.reason!,
            });
          }
        }
      });

      const students = await prisma.student.findMany({
        where: { id: { in: body.studentIds } },
        select: { userId: true },
      });

      await notifyMultipleUsers(
        students.map((s) => s.userId),
        {
          category: body.decision === 'APPROVE' ? 'ATTENDANCE_APPROVED' : 'ATTENDANCE_REJECTED',
          title:
            body.decision === 'APPROVE'
              ? `Attendance Approved: ${session.subject.code}`
              : `Attendance Rejected: ${session.subject.code}`,
          message:
            body.decision === 'APPROVE'
              ? `Your attendance for ${session.subject.name} has been approved.`
              : `Your attendance request was rejected: ${body.reason}.`,
          metadata: { sessionId: session.id },
        }
      );

      await logAudit({
        userId: req.user!.userId,
        action: `BULK_${body.decision}`,
        entityType: 'ClassSession',
        entityId: session.id,
        ipAddress: req.ip,
        details: { count: body.studentIds.length },
        terminalLevel: body.decision === 'APPROVE' ? 'OK' : 'WARN',
        terminalMessage: `Bulk ${body.decision} applied to ${body.studentIds.length} students in ${session.subject.code}`,
      });

      emitSessionEvent(session.id, 'session:student_reviewed', {
        sessionId: session.id,
        bulk: true,
        count: body.studentIds.length,
        decision: body.decision,
      });

      res.json({ success: true, data: { updatedCount: body.studentIds.length } });
    } catch (err) {
      next(err);
    }
  }
);

const finalizeSchema = z.object({
  excusedStudentIds: z.array(z.string()).optional().default([]),
});

/**
 * POST /api/sessions/:id/finalize
 * Marks non-submitters as ABSENT (or EXCUSED if authorized), closes active codes, sets session FINALIZED.
 */
router.post(
  '/:id/finalize',
  requireAuth,
  requireRole(RoleName.FACULTY, RoleName.ADMIN),
  async (req, res, next) => {
    try {
      const body = finalizeSchema.parse(req.body ?? {});
      const session = await prisma.classSession.findUnique({
        where: { id: String(req.params.id) },
        include: { subject: true, section: true },
      });
      if (!session) throw new AppError(404, 'Session not found', 'NOT_FOUND');

      const facultyId = req.user!.facultyId ?? session.facultyId;
      const now = new Date();

      const enrollments = await prisma.enrollment.findMany({
        where: {
          subjectId: session.subjectId,
          isActive: true,
          student: { sectionId: session.sectionId },
        },
        include: { student: { select: { id: true, userId: true } } },
      });

      const existingRecords = await prisma.attendanceRecord.findMany({
        where: { sessionId: session.id },
      });
      const existingRecordStudentIds = new Set(existingRecords.map((r) => r.studentId));
      const excusedSet = new Set(body.excusedStudentIds);

      const pendingRequests = await prisma.attendanceRequest.findMany({
        where: { sessionId: session.id, status: RequestStatus.PENDING },
      });
      if (pendingRequests.length > 0) {
        throw new AppError(
          400,
          `${pendingRequests.length} student request(s) are still PENDING. Approve or reject them before finalizing.`,
          'PENDING_REQUESTS_REMAIN'
        );
      }

      const absentStudentUserIds: string[] = [];

      await prisma.$transaction(async (tx) => {
        await tx.attendanceCode.updateMany({
          where: { sessionId: session.id, isActive: true },
          data: { isActive: false, revokedAt: now },
        });

        for (const en of enrollments) {
          if (!existingRecordStudentIds.has(en.studentId)) {
            const isExcused = excusedSet.has(en.studentId);
            await tx.attendanceRecord.create({
              data: {
                sessionId: session.id,
                studentId: en.studentId,
                status: isExcused ? AttendanceStatus.EXCUSED : AttendanceStatus.ABSENT,
                finalizedByFacultyId: facultyId,
                markedAt: now,
                remarks: isExcused
                  ? 'Authorized absence exception'
                  : session.attendanceMethod === VerificationMethod.DYNAMIC_CODE
                    ? 'Did not submit attendance code before finalization'
                    : 'Did not mark attendance before session ended',
              },
            });
            if (!isExcused) absentStudentUserIds.push(en.student.userId);
          }
        }

        await tx.classSession.update({
          where: { id: session.id },
          data: {
            status: SessionStatus.FINALIZED,
            finalizedAt: now,
          },
        });
      });

      await notifyMultipleUsers(absentStudentUserIds, {
        category: 'SESSION_ABSENT',
        title: `Marked Absent: ${session.subject.code}`,
        message: `Session for ${session.subject.name} was finalized. No approved submission was recorded.`,
        metadata: { sessionId: session.id },
      });

      await logAudit({
        userId: req.user!.userId,
        action: 'SESSION_FINALIZED',
        entityType: 'ClassSession',
        entityId: session.id,
        ipAddress: req.ip,
        details: { markedAbsentCount: absentStudentUserIds.length },
        terminalLevel: 'OK',
        terminalMessage: `Session ${session.subject.code} (${session.section.name}) FINALIZED (${absentStudentUserIds.length} absent)`,
      });

      emitSessionEvent(session.id, 'session:finalized', { sessionId: session.id, finalizedAt: now });
      res.json({ success: true, data: { sessionId: session.id, status: SessionStatus.FINALIZED } });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/:id/export',
  requireAuth,
  requireRole(RoleName.FACULTY, RoleName.ADMIN, RoleName.DEPT_ADMIN),
  async (req, res, next) => {
    try {
      const session = await prisma.classSession.findUnique({
        where: { id: String(req.params.id) },
        include: { subject: true, section: true },
      });
      if (!session) throw new AppError(404, 'Session not found', 'NOT_FOUND');

      const records = await prisma.attendanceRecord.findMany({
        where: { sessionId: session.id },
        include: { student: { include: { user: true } } },
        orderBy: { student: { usn: 'asc' } },
      });

      const lines = ['USN,Student Name,Subject Code,Section,Status,Marked At,Remarks'];
      for (const rec of records) {
        const remarks = (rec.remarks ?? '').replace(/"/g, '""');
        lines.push(
          `"${rec.student.usn}","${rec.student.user.fullName}","${session.subject.code}","${session.section.name}","${rec.status}","${rec.markedAt.toISOString()}","${remarks}"`
        );
      }

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="rymec-attendx-${session.subject.code}-${session.section.name}.csv"`
      );
      res.send(lines.join('\n'));
    } catch (err) {
      next(err);
    }
  }
);

export default router;
