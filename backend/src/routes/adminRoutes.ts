import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { AttendanceStatus, DeviceStatus, IncidentStatus, RoleName } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { env } from '../config/env';
import { AppError, requireAuth, requireRole } from '../middleware/auth';
import { logAudit } from '../services/auditService';

const router = Router();

const overviewCache = new Map<string, { data: any; time: number }>();
const OVERVIEW_CACHE_TTL = 15 * 1000; // 15 seconds

/**
 * GET /api/admin/overview
 * Rich institution / department analytics + explainable AI insights (FastAPI ML or rules fallback).
 */
router.get(
  '/overview',
  requireAuth,
  requireRole(RoleName.ADMIN, RoleName.DEPT_ADMIN, RoleName.FACULTY),
  async (req, res, next) => {
    try {
      const { role, departmentId } = req.user!;
      const deptFilter = role === RoleName.DEPT_ADMIN && departmentId ? { departmentId } : {};

      const [
        totalStudents,
        totalFaculty,
        departments,
        activeSessions,
        allRecords,
        subjects,
        confirmedIncidents,
        pendingAppeals,
        openProxyAlerts,
        studentsWithRecords,
      ] = await Promise.all([
        prisma.student.count({ where: deptFilter }),
        prisma.faculty.count({ where: deptFilter }),
        prisma.department.findMany({ include: { _count: { select: { students: true, faculty: true, subjects: true } } } }),
        prisma.classSession.count({
          where: {
            status: { in: ['ACTIVE', 'VERIFICATION_OPEN'] },
            ...(role === RoleName.DEPT_ADMIN && departmentId ? { subject: { departmentId } } : {}),
          },
        }),
        prisma.attendanceRecord.findMany({
          include: {
            session: {
              include: {
                subject: { select: { id: true, code: true, name: true, departmentId: true } },
              },
            },
          },
        }),
        prisma.subject.findMany({
          where: deptFilter,
          include: { department: { select: { code: true } } },
        }),
        prisma.attendanceIncident.count({
          where: {
            status: IncidentStatus.CONFIRMED_PROXY,
            ...(role === RoleName.DEPT_ADMIN && departmentId ? { subject: { departmentId } } : {}),
          },
        }),
        prisma.studentAppeal.count({
          where: {
            status: { in: ['PENDING', 'UNDER_REVIEW'] },
            ...(role === RoleName.DEPT_ADMIN && departmentId
              ? { incident: { subject: { departmentId } } }
              : {}),
          },
        }),
        prisma.proxyAlert.count({ where: { isResolved: false } }),
        prisma.student.findMany({
          where: deptFilter,
          include: {
            user: { select: { fullName: true, email: true } },
            section: { select: { name: true } },
            attendanceRecords: true,
          },
        }),
      ]);

      const scopedRecords =
        role === RoleName.DEPT_ADMIN && departmentId
          ? allRecords.filter((r) => r.session.subject.departmentId === departmentId)
          : allRecords;

      const presentTotal = scopedRecords.filter(
        (r) => r.status === AttendanceStatus.PRESENT || r.status === AttendanceStatus.EXCUSED
      ).length;
      const overallAttendancePct =
        scopedRecords.length > 0
          ? Number(((presentTotal / scopedRecords.length) * 100).toFixed(1))
          : 100;

      // Low attendance students (<75%)
      const lowAttendanceStudents = studentsWithRecords
        .map((s) => {
          const total = s.attendanceRecords.length;
          const present = s.attendanceRecords.filter(
            (r) => r.status === AttendanceStatus.PRESENT || r.status === AttendanceStatus.EXCUSED
          ).length;
          const pct = total > 0 ? Number(((present / total) * 100).toFixed(1)) : 100;
          return {
            studentId: s.id,
            usn: s.usn,
            fullName: s.user.fullName,
            section: s.section.name,
            total,
            present,
            percentage: pct,
          };
        })
        .filter((s) => s.total > 0 && s.percentage < 75)
        .sort((a, b) => a.percentage - b.percentage);

      // Subject-wise analytics
      const subjectAnalytics = subjects.map((subj) => {
        const recs = scopedRecords.filter((r) => r.session.subjectId === subj.id);
        const pres = recs.filter(
          (r) => r.status === AttendanceStatus.PRESENT || r.status === AttendanceStatus.EXCUSED
        ).length;
        const pct = recs.length > 0 ? Number(((pres / recs.length) * 100).toFixed(1)) : 0;
        return {
          subjectId: subj.id,
          code: subj.code,
          name: subj.name,
          departmentCode: subj.department.code,
          totalRecords: recs.length,
          presentRecords: pres,
          attendancePct: pct,
          atRisk: recs.length > 0 && pct < subj.minAttendancePct,
        };
      });

      // Department comparison
      const departmentComparison = departments.map((d) => {
        const recs = allRecords.filter((r) => r.session.subject.departmentId === d.id);
        const pres = recs.filter(
          (r) => r.status === AttendanceStatus.PRESENT || r.status === AttendanceStatus.EXCUSED
        ).length;
        return {
          code: d.code,
          name: d.name,
          students: d._count.students,
          faculty: d._count.faculty,
          subjects: d._count.subjects,
          attendancePct: recs.length > 0 ? Number(((pres / recs.length) * 100).toFixed(1)) : 0,
        };
      });

      // Daily attendance trend (sorted by sessionDate)
      const trendMap = new Map<string, { present: number; absent: number }>();
      for (const r of scopedRecords) {
        const day = r.session.sessionDate.toISOString().slice(0, 10);
        const cur = trendMap.get(day) ?? { present: 0, absent: 0 };
        if (r.status === AttendanceStatus.PRESENT || r.status === AttendanceStatus.EXCUSED) {
          cur.present += 1;
        } else {
          cur.absent += 1;
        }
        trendMap.set(day, cur);
      }
      const attendanceTrend = [...trendMap.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, val]) => ({
          date,
          present: val.present,
          absent: val.absent,
          rate:
            val.present + val.absent > 0
              ? Number(((val.present / (val.present + val.absent)) * 100).toFixed(1))
              : 0,
        }));

      // AI Insights (Python FastAPI ML service with automatic explainable fallback)
      let aiInsights: {
        source: string;
        summary: string;
        insights: Array<{ title: string; severity: string; explanation: string; metric: string }>;
      } = {
        source: 'RULES_ENGINE_FALLBACK',
        summary: 'Automated rules engine active (Python ML service optional).',
        insights: [],
      };

      const fallbackInsights = () => {
        const items: Array<{ title: string; severity: string; explanation: string; metric: string }> = [];
        if (lowAttendanceStudents.length > 0) {
          items.push({
            title: 'Early Low-Attendance Risk Warning',
            severity: 'HIGH',
            explanation: `${lowAttendanceStudents.length} student(s) currently fall below the 75% institutional threshold (lowest: ${lowAttendanceStudents[0].usn} at ${lowAttendanceStudents[0].percentage}%).`,
            metric: `${lowAttendanceStudents.length} at-risk`,
          });
        }
        const riskySubj = subjectAnalytics.find((s) => s.totalRecords > 0 && s.attendancePct < 80);
        if (riskySubj) {
          items.push({
            title: `Subject Attendance Dip: ${riskySubj.code}`,
            severity: 'MEDIUM',
            explanation: `${riskySubj.name} averages ${riskySubj.attendancePct}% across ${riskySubj.totalRecords} logged records.`,
            metric: `${riskySubj.attendancePct}%`,
          });
        }
        if (confirmedIncidents > 0 || openProxyAlerts > 0) {
          items.push({
            title: 'Integrity Anomaly Pattern Monitoring',
            severity: confirmedIncidents > 0 ? 'HIGH' : 'MEDIUM',
            explanation: `${confirmedIncidents} confirmed proxy incident(s) and ${openProxyAlerts} unresolved submission alert(s) require faculty verification attention.`,
            metric: `${confirmedIncidents + openProxyAlerts} flags`,
          });
        }
        if (items.length === 0) {
          items.push({
            title: 'Healthy Campus Attendance Baseline',
            severity: 'LOW',
            explanation: 'All tracked sections maintain >=75% attendance with zero unresolved anomaly clusters.',
            metric: `${overallAttendancePct}%`,
          });
        }
        return {
          source: 'RULES_ENGINE_FALLBACK',
          summary: 'Explainable attendance trend & anomaly risk analysis.',
          insights: items,
        };
      };

      const skipLocalMl =
        env.ML_SERVICE_URL.includes('127.0.0.1') &&
        (process.env.VERCEL === '1' || env.NODE_ENV === 'production');

      if (skipLocalMl) {
        aiInsights = fallbackInsights();
      } else {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 1200);
          const mlRes = await fetch(`${env.ML_SERVICE_URL}/analyze-trends`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              overall_pct: overallAttendancePct,
              low_attendance_students: lowAttendanceStudents,
              subject_analytics: subjectAnalytics,
              trend: attendanceTrend,
              confirmed_incidents: confirmedIncidents,
              open_alerts: openProxyAlerts,
            }),
            signal: controller.signal,
          });
          clearTimeout(timer);
          if (mlRes.ok) {
            const parsed = (await mlRes.json()) as typeof aiInsights;
            aiInsights = parsed;
          } else {
            aiInsights = fallbackInsights();
          }
        } catch {
          aiInsights = fallbackInsights();
        }
      }

      const overviewData = {
        kpis: {
          totalStudents,
          totalFaculty,
          totalDepartments: departments.length,
          activeSessions,
          overallAttendancePct,
          lowAttendanceCount: lowAttendanceStudents.length,
          confirmedIncidents,
          pendingAppeals,
          openProxyAlerts,
        },
        lowAttendanceStudents,
        subjectAnalytics,
        departmentComparison,
        attendanceTrend,
        aiInsights,
      };

      res.json({
        success: true,
        data: overviewData,
      });
    } catch (err) {
      next(err);
    }
  }
);

let cachedMetadata: any = null;
let cachedMetadataTime = 0;
const METADATA_CACHE_TTL = 30 * 1000; // 30 seconds cache for instant response

export function invalidateMetadataCache() {
  cachedMetadata = null;
  cachedMetadataTime = 0;
}

router.get(
  '/metadata',
  requireAuth,
  requireRole(RoleName.ADMIN, RoleName.DEPT_ADMIN, RoleName.FACULTY),
  async (_req, res, next) => {
    try {

      const [departments, semesters, sections, subjects, faculty, students, timetables, policies, pendingDevices, classrooms] =
        await Promise.all([
          prisma.department.findMany({ orderBy: { code: 'asc' } }),
          prisma.semester.findMany({ orderBy: { number: 'asc' } }),
          prisma.section.findMany({
            include: { department: true, semester: true, _count: { select: { students: true } } },
            orderBy: { name: 'asc' },
          }),
          prisma.subject.findMany({
            include: {
              department: true,
              semester: true,
              primaryFaculty: { include: { user: { select: { fullName: true } } } },
            },
            orderBy: { code: 'asc' },
          }),
          prisma.faculty.findMany({
            include: { user: { select: { id: true, fullName: true, email: true, isActive: true } }, department: true },
            orderBy: { employeeCode: 'asc' },
          }),
          prisma.student.findMany({
            include: {
              user: { select: { id: true, fullName: true, email: true, isActive: true } },
              department: true,
              section: { include: { semester: true } },
            },
            orderBy: { usn: 'asc' },
          }),
          prisma.timetable.findMany({
            include: {
              subject: true,
              section: true,
              faculty: { include: { user: { select: { fullName: true } } } },
            },
            orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
          }),
          prisma.attendancePolicy.findMany({ include: { department: true } }),
          prisma.studentDevice.findMany({
            where: { status: DeviceStatus.PENDING_REPLACEMENT },
            include: { student: { include: { user: { select: { fullName: true } } } } },
          }),
          prisma.classroom.findMany({ orderBy: { name: 'asc' } }),
        ]);

      cachedMetadata = {
        departments,
        semesters,
        sections,
        subjects,
        faculty,
        students,
        timetables,
        policies,
        pendingDevices,
        classrooms,
      };
      cachedMetadataTime = Date.now();

      res.json({
        success: true,
        data: cachedMetadata,
      });
    } catch (err) {
      next(err);
    }
  }
);

const createDeptSchema = z.object({
  code: z.string().min(2).max(10).transform((s) => s.toUpperCase()),
  name: z.string().min(3),
  building: z.string().optional(),
});

router.post('/departments', requireAuth, requireRole(RoleName.ADMIN), async (req, res, next) => {
  try {
    const body = createDeptSchema.parse(req.body);
    const dept = await prisma.department.create({ data: body });
    await logAudit({
      userId: req.user!.userId,
      action: 'DEPARTMENT_CREATED',
      entityType: 'Department',
      entityId: dept.id,
      ipAddress: req.ip,
      terminalMessage: `Department ${dept.code} (${dept.name}) created`,
    });
    res.status(201).json({ success: true, data: dept });
  } catch (err) {
    next(err);
  }
});

const createStudentSchema = z.object({
  fullName: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6).default('AttendX@2026'),
  usn: z.string().min(5).transform((s) => s.toUpperCase()),
  departmentId: z.string().min(1),
  sectionId: z.string().min(1),
  batchYear: z.coerce.number().int().default(2024),
  parentEmail: z.string().email().optional(),
});

router.post('/students', requireAuth, requireRole(RoleName.ADMIN), async (req, res, next) => {
  try {
    const body = createStudentSchema.parse(req.body);
    const studentRole = await prisma.role.findUniqueOrThrow({ where: { name: RoleName.STUDENT } });
    const passwordHash = await bcrypt.hash(body.password, 10);

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: body.email.toLowerCase(),
          passwordHash,
          fullName: body.fullName,
          roleId: studentRole.id,
          departmentId: body.departmentId,
        },
      });

      const student = await tx.student.create({
        data: {
          userId: user.id,
          usn: body.usn,
          departmentId: body.departmentId,
          sectionId: body.sectionId,
          batchYear: body.batchYear,
          barcodeToken: `RYMEC-ID-${body.usn}`,
          parentEmail: body.parentEmail ?? null,
        },
      });

      // Auto-enroll in department's subjects
      const subjects = await tx.subject.findMany({ where: { departmentId: body.departmentId } });
      for (const subj of subjects) {
        await tx.enrollment.create({ data: { studentId: student.id, subjectId: subj.id } });
      }

      return student;
    });

    await logAudit({
      userId: req.user!.userId,
      action: 'STUDENT_CREATED',
      entityType: 'Student',
      entityId: created.id,
      ipAddress: req.ip,
      terminalMessage: `Student ${body.usn} (${body.fullName}) provisioned`,
    });

    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
});

const createFacultySchema = z.object({
  fullName: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6).default('AttendX@2026'),
  employeeCode: z.string().min(3).transform((s) => s.toUpperCase()),
  departmentId: z.string().min(1),
  designation: z.string().default('Assistant Professor'),
});

router.post('/faculty', requireAuth, requireRole(RoleName.ADMIN), async (req, res, next) => {
  try {
    const body = createFacultySchema.parse(req.body);
    const facRole = await prisma.role.findUniqueOrThrow({ where: { name: RoleName.FACULTY } });
    const passwordHash = await bcrypt.hash(body.password, 10);

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: body.email.toLowerCase(),
          passwordHash,
          fullName: body.fullName,
          roleId: facRole.id,
          departmentId: body.departmentId,
        },
      });
      return tx.faculty.create({
        data: {
          userId: user.id,
          employeeCode: body.employeeCode,
          departmentId: body.departmentId,
          designation: body.designation,
        },
      });
    });

    await logAudit({
      userId: req.user!.userId,
      action: 'FACULTY_CREATED',
      entityType: 'Faculty',
      entityId: created.id,
      ipAddress: req.ip,
      terminalMessage: `Faculty ${body.employeeCode} (${body.fullName}) provisioned`,
    });

    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
});

const createSubjectSchema = z.object({
  code: z.string().min(2).max(20).transform((s) => s.toUpperCase().trim()),
  name: z.string().min(2).max(160).transform((s) => s.trim()),
  scheme: z.string().min(2).max(40).optional().default('VTU 2022'),
  credits: z.coerce.number().int().min(1).max(12).default(4),
  departmentId: z.string().optional(),
  branch: z.string().optional(),
  semesterId: z.string().optional(),
  semester: z.coerce.number().int().min(1).max(8).optional(),
  primaryFacultyId: z.string().optional(),
  minAttendancePct: z.coerce.number().min(50).max(95).default(75),
});

router.post(
  '/subjects',
  requireAuth,
  requireRole(RoleName.FACULTY, RoleName.DEPT_ADMIN, RoleName.ADMIN),
  async (req, res, next) => {
    try {
      const body = createSubjectSchema.parse(req.body);

      let resolvedDeptId = body.departmentId;
      if (!resolvedDeptId && body.branch) {
        const dept = await prisma.department.upsert({
          where: { code: body.branch.toUpperCase().trim() },
          update: {},
          create: {
            code: body.branch.toUpperCase().trim(),
            name: `${body.branch.toUpperCase().trim()} Engineering`,
            building: 'Academic Block',
          },
        });
        resolvedDeptId = dept.id;
      }

      let resolvedSemId = body.semesterId;
      if (!resolvedSemId && body.semester) {
        const sem = await prisma.semester.upsert({
          where: { label: `Semester ${body.semester}` },
          update: {},
          create: {
            number: body.semester,
            label: `Semester ${body.semester}`,
            startDate: new Date(new Date().getFullYear(), 0, 1),
            endDate: new Date(new Date().getFullYear(), 11, 31),
            isCurrent: true,
          },
        });
        resolvedSemId = sem.id;
      }

      if (!resolvedDeptId || !resolvedSemId) {
        throw new AppError(400, 'Please specify Branch/Department and Semester', 'MISSING_SCOPE');
      }

      // If subject code already exists, return friendly error or return existing if same dept/sem
      const existing = await prisma.subject.findUnique({ where: { code: body.code } });
      if (existing) {
        if (existing.departmentId === resolvedDeptId && existing.semesterId === resolvedSemId) {
          invalidateMetadataCache();
          return res.status(200).json({ success: true, data: existing });
        }
        throw new AppError(409, `Subject code ${body.code} already exists in curriculum.`, 'DUPLICATE_SUBJECT');
      }

      const subject = await prisma.subject.create({
        data: {
          code: body.code,
          name: body.name,
          scheme: body.scheme,
          credits: body.credits,
          departmentId: resolvedDeptId,
          semesterId: resolvedSemId,
          primaryFacultyId: body.primaryFacultyId ?? req.user!.facultyId ?? null,
          minAttendancePct: body.minAttendancePct,
        },
        include: {
          department: true,
          semester: true,
        },
      });

      // Auto-enroll existing students of that department & semester
      const students = await prisma.student.findMany({
        where: { departmentId: resolvedDeptId, section: { semesterId: resolvedSemId } },
      });
      if (students.length > 0) {
        await prisma.enrollment.createMany({
          data: students.map((s) => ({ studentId: s.id, subjectId: subject.id })),
          skipDuplicates: true,
        });
      }

      invalidateMetadataCache();

      await logAudit({
        userId: req.user!.userId,
        action: 'SUBJECT_CREATED',
        entityType: 'Subject',
        entityId: subject.id,
        ipAddress: req.ip,
        terminalMessage: `Subject ${subject.code} (${subject.name}) added`,
      });

      res.status(201).json({ success: true, data: subject });
    } catch (err) {
      next(err);
    }
  }
);

const createTimetableSchema = z.object({
  subjectId: z.string().min(1),
  facultyId: z.string().min(1),
  sectionId: z.string().min(1),
  semesterId: z.string().min(1),
  dayOfWeek: z.coerce.number().int().min(1).max(6),
  startTime: z.string().min(4),
  endTime: z.string().min(4),
  room: z.string().min(2),
});

router.post('/timetables', requireAuth, requireRole(RoleName.ADMIN), async (req, res, next) => {
  try {
    const body = createTimetableSchema.parse(req.body);
    const tt = await prisma.timetable.create({
      data: body,
      include: { subject: true, section: true },
    });

    await logAudit({
      userId: req.user!.userId,
      action: 'TIMETABLE_CREATED',
      entityType: 'Timetable',
      entityId: tt.id,
      ipAddress: req.ip,
      terminalMessage: `Timetable slot added: ${tt.subject.code} for ${tt.section.name} (${tt.startTime}-${tt.endTime})`,
    });

    res.status(201).json({ success: true, data: tt });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:id/toggle', requireAuth, requireRole(RoleName.ADMIN), async (req, res, next) => {
  try {
    const userId = String(req.params.id);
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError(404, 'User not found', 'NOT_FOUND');
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { isActive: !user.isActive },
      select: { id: true, email: true, isActive: true },
    });
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/devices/:id/approve',
  requireAuth,
  requireRole(RoleName.ADMIN, RoleName.DEPT_ADMIN),
  async (req, res, next) => {
    try {
      const deviceId = String(req.params.id);
      const device = await prisma.studentDevice.findUnique({ where: { id: deviceId } });
      if (!device) throw new AppError(404, 'Device not found', 'NOT_FOUND');

      await prisma.$transaction([
        prisma.studentDevice.updateMany({
          where: { studentId: device.studentId, id: { not: device.id } },
          data: { status: DeviceStatus.REVOKED, isPrimary: false },
        }),
        prisma.studentDevice.update({
          where: { id: device.id },
          data: {
            status: DeviceStatus.ACTIVE,
            isPrimary: true,
            approvedByUserId: req.user!.userId,
          },
        }),
      ]);

      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  }
);

const policySchema = z.object({
  departmentId: z.string().nullable().optional(),
  minAttendancePct: z.coerce.number().min(50).max(95),
  codeValiditySeconds: z.coerce.number().int().min(30).max(300),
  finalWindowMinutes: z.coerce.number().int().min(5).max(30),
  enforceFinalWindow: z.boolean(),
  maxDevicesPerStudent: z.coerce.number().int().min(1).max(5),
  requireDeviceApproval: z.boolean(),
  escalateAfterConfirmedCount: z.coerce.number().int().min(1).max(5),
  autoEmailParentOnWarning: z.boolean().default(false),
  gpsEnabled: z.boolean().default(true),
  barcodeEnabled: z.boolean().default(true),
  defaultGpsRadiusMeters: z.coerce.number().int().min(10).max(500).default(30),
  maxGpsAccuracyMeters: z.coerce.number().int().min(5).max(200).default(30),
});

router.put(
  '/policies',
  requireAuth,
  requireRole(RoleName.ADMIN, RoleName.DEPT_ADMIN),
  async (req, res, next) => {
    try {
      const body = policySchema.parse(req.body);
      const deptId =
        req.user!.role === RoleName.DEPT_ADMIN
          ? req.user!.departmentId
          : body.departmentId ?? null;

      const policyValues = {
        minAttendancePct: body.minAttendancePct,
        codeValiditySeconds: body.codeValiditySeconds,
        finalWindowMinutes: body.finalWindowMinutes,
        enforceFinalWindow: body.enforceFinalWindow,
        maxDevicesPerStudent: body.maxDevicesPerStudent,
        requireDeviceApproval: body.requireDeviceApproval,
        escalateAfterConfirmedCount: body.escalateAfterConfirmedCount,
        autoEmailParentOnWarning: body.autoEmailParentOnWarning,
        gpsEnabled: body.gpsEnabled,
        barcodeEnabled: body.barcodeEnabled,
        defaultGpsRadiusMeters: body.defaultGpsRadiusMeters,
        maxGpsAccuracyMeters: body.maxGpsAccuracyMeters,
      };

      let policy;
      if (deptId) {
        policy = await prisma.attendancePolicy.upsert({
          where: { departmentId: deptId },
          update: policyValues,
          create: {
            departmentId: deptId,
            ...policyValues,
          },
        });
      } else {
        const existingGlobal = await prisma.attendancePolicy.findFirst({ where: { departmentId: null } });
        if (existingGlobal) {
          policy = await prisma.attendancePolicy.update({
            where: { id: existingGlobal.id },
            data: policyValues,
          });
        } else {
          policy = await prisma.attendancePolicy.create({ data: { ...policyValues, departmentId: null } });
        }
      }

      invalidateMetadataCache();

      await logAudit({
        userId: req.user!.userId,
        action: 'POLICY_UPDATED',
        entityType: 'AttendancePolicy',
        entityId: policy.id,
        ipAddress: req.ip,
        terminalLevel: 'INFO',
        terminalMessage: `Attendance policy updated (min ${body.minAttendancePct}%, GPS=${body.gpsEnabled}, Barcode=${body.barcodeEnabled})`,
      });

      res.json({ success: true, data: policy });
    } catch (err) {
      next(err);
    }
  }
);

// --- Classroom GPS Configuration ---

const classroomSchema = z.object({
  name: z.string().trim().min(1).max(60),
  building: z.string().trim().min(1).max(100),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  radiusMeters: z.coerce.number().int().min(10).max(500).default(30),
  isActive: z.boolean().default(true),
});

router.get(
  '/classrooms',
  requireAuth,
  requireRole(RoleName.ADMIN, RoleName.DEPT_ADMIN, RoleName.FACULTY),
  async (_req, res, next) => {
    try {
      const classrooms = await prisma.classroom.findMany({ orderBy: { name: 'asc' } });
      res.json({ success: true, data: classrooms });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/classrooms', requireAuth, requireRole(RoleName.ADMIN), async (req, res, next) => {
  try {
    const body = classroomSchema.parse(req.body);
    const existing = await prisma.classroom.findUnique({ where: { name: body.name } });
    if (existing) {
      throw new AppError(409, `Classroom "${body.name}" already exists.`, 'DUPLICATE_CLASSROOM');
    }
    const classroom = await prisma.classroom.create({ data: body });
    invalidateMetadataCache();

    await logAudit({
      userId: req.user!.userId,
      action: 'CLASSROOM_CREATED',
      entityType: 'Classroom',
      entityId: classroom.id,
      ipAddress: req.ip,
      terminalMessage: `Classroom ${classroom.name} (${classroom.building}) GPS geofence configured (${classroom.radiusMeters}m)`,
    });

    res.status(201).json({ success: true, data: classroom });
  } catch (err) {
    next(err);
  }
});

router.patch('/classrooms/:id', requireAuth, requireRole(RoleName.ADMIN), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const body = classroomSchema.partial().parse(req.body);
    const existing = await prisma.classroom.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Classroom not found', 'NOT_FOUND');

    const updated = await prisma.classroom.update({ where: { id }, data: body });
    invalidateMetadataCache();

    await logAudit({
      userId: req.user!.userId,
      action: 'CLASSROOM_UPDATED',
      entityType: 'Classroom',
      entityId: updated.id,
      ipAddress: req.ip,
      terminalMessage: `Classroom ${updated.name} GPS config updated (active=${updated.isActive}, radius=${updated.radiusMeters}m)`,
    });

    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/classrooms/:id', requireAuth, requireRole(RoleName.ADMIN), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.classroom.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'Classroom not found', 'NOT_FOUND');

    await prisma.classroom.delete({ where: { id } });
    invalidateMetadataCache();

    await logAudit({
      userId: req.user!.userId,
      action: 'CLASSROOM_DELETED',
      entityType: 'Classroom',
      entityId: id,
      ipAddress: req.ip,
      terminalMessage: `Classroom ${existing.name} deleted`,
    });

    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

// --- College ID Barcode Management ---

router.get(
  '/barcodes',
  requireAuth,
  requireRole(RoleName.ADMIN, RoleName.DEPT_ADMIN),
  async (req, res, next) => {
    try {
      const { role, departmentId } = req.user!;
      const where = role === RoleName.DEPT_ADMIN && departmentId ? { departmentId } : {};

      const students = await prisma.student.findMany({
        where,
        include: {
          user: { select: { fullName: true, email: true, isActive: true } },
          department: { select: { code: true, name: true } },
          section: { select: { name: true } },
        },
        orderBy: { usn: 'asc' },
      });

      res.json({
        success: true,
        data: students.map((s) => ({
          studentId: s.id,
          usn: s.usn,
          fullName: s.user.fullName,
          email: s.user.email,
          isActive: s.user.isActive,
          departmentCode: s.department.code,
          sectionName: s.section.name,
          barcodeToken: s.barcodeToken,
          registered: Boolean(s.barcodeToken && s.barcodeToken.trim().length > 0),
        })),
      });
    } catch (err) {
      next(err);
    }
  }
);

const updateBarcodeSchema = z.object({
  barcodeToken: z.string().trim().min(2, 'Barcode must be at least 2 characters').max(128).nullable(),
});

router.patch(
  '/students/:id/barcode',
  requireAuth,
  requireRole(RoleName.ADMIN, RoleName.DEPT_ADMIN),
  async (req, res, next) => {
    try {
      const studentId = String(req.params.id);
      const body = updateBarcodeSchema.parse(req.body);

      const student = await prisma.student.findUnique({
        where: { id: studentId },
        include: { user: { select: { fullName: true } } },
      });
      if (!student) throw new AppError(404, 'Student not found', 'NOT_FOUND');

      if (body.barcodeToken) {
        const duplicate = await prisma.student.findFirst({
          where: {
            barcodeToken: body.barcodeToken,
            id: { not: studentId },
          },
          select: { id: true, usn: true },
        });
        if (duplicate) {
          throw new AppError(
            409,
            `Barcode "${body.barcodeToken}" is already assigned to USN ${duplicate.usn}.`,
            'DUPLICATE_BARCODE'
          );
        }
      }

      const updated = await prisma.student.update({
        where: { id: studentId },
        data: { barcodeToken: body.barcodeToken },
      });
      invalidateMetadataCache();

      await logAudit({
        userId: req.user!.userId,
        action: 'STUDENT_BARCODE_UPDATED',
        entityType: 'Student',
        entityId: studentId,
        ipAddress: req.ip,
        terminalMessage: `Barcode updated for ${student.usn} (${updated.barcodeToken ?? 'CLEARED'})`,
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/audit-logs',
  requireAuth,
  requireRole(RoleName.ADMIN, RoleName.DEPT_ADMIN),
  async (_req, res, next) => {
    try {
      const logs = await prisma.auditLog.findMany({
        include: { user: { select: { fullName: true, email: true } } },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
      res.json({ success: true, data: logs });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/export-report',
  requireAuth,
  requireRole(RoleName.ADMIN, RoleName.DEPT_ADMIN),
  async (_req, res, next) => {
    try {
      const students = await prisma.student.findMany({
        include: {
          user: { select: { fullName: true, email: true } },
          department: { select: { code: true } },
          section: { select: { name: true } },
          attendanceRecords: true,
        },
        orderBy: { usn: 'asc' },
      });

      const lines = ['USN,Name,Department,Section,Total Classes,Present,Absent,Percentage'];
      for (const s of students) {
        const total = s.attendanceRecords.length;
        const present = s.attendanceRecords.filter(
          (r) => r.status === AttendanceStatus.PRESENT || r.status === AttendanceStatus.EXCUSED
        ).length;
        const absent = total - present;
        const pct = total > 0 ? ((present / total) * 100).toFixed(1) : '100.0';
        lines.push(
          `"${s.usn}","${s.user.fullName}","${s.department.code}","${s.section.name}",${total},${present},${absent},${pct}%`
        );
      }

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="rymec-attendx-summary.csv"');
      res.send(lines.join('\n'));
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/db-tables',
  requireAuth,
  requireRole(RoleName.ADMIN),
  async (req, res, next) => {
    try {
      const tableMeta = await prisma.$queryRawUnsafe<Array<{ table_name: string }>>(
        `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name;`
      );
      const allowedNames = tableMeta.map((t) => t.table_name);

      const stats = await prisma.$queryRawUnsafe<Array<{ table_name: string; row_count: number }>>(
        `SELECT relname AS table_name, n_live_tup::int AS row_count FROM pg_stat_user_tables WHERE schemaname = 'public' ORDER BY relname;`
      );
      const statMap = new Map(stats.map((s) => [s.table_name, s.row_count]));

      const tables = allowedNames.map((name) => ({
        name,
        rowCount: statMap.get(name) ?? 0,
      }));

      const requested = typeof req.query.table === 'string' ? req.query.table.trim() : '';
      let selectedTable: string | null = null;
      let columns: string[] = [];
      let rows: Array<Record<string, any>> = [];
      let exactCount = 0;

      if (requested) {
        if (!allowedNames.includes(requested)) {
          throw new AppError(400, `Unknown table: ${requested}`, 'INVALID_TABLE');
        }
        selectedTable = requested;
        const colRows = await prisma.$queryRawUnsafe<Array<{ column_name: string }>>(
          `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position;`,
          requested
        );
        columns = colRows.map((c) => c.column_name).filter((c) => c !== 'password_hash');

        const safeCols = columns.map((c) => `"${c}"`).join(', ');
        const [countRes, rawRows] = await Promise.all([
          prisma.$queryRawUnsafe<Array<{ cnt: number }>>(`SELECT COUNT(*)::int AS cnt FROM "public"."${requested}";`),
          prisma.$queryRawUnsafe<Array<Record<string, any>>>(
            `SELECT ${safeCols} FROM "public"."${requested}" LIMIT 50;`
          ),
        ]);
        exactCount = countRes[0]?.cnt ?? 0;
        rows = rawRows.map((r) => {
          const copy: Record<string, any> = {};
          for (const col of columns) {
            const val = r[col];
            if (col === 'avatar_url' && typeof val === 'string' && val.length > 60) {
              copy[col] = '[Profile Photo Stored]';
            } else if (val instanceof Date) {
              copy[col] = val.toISOString();
            } else if (typeof val === 'object' && val !== null) {
              copy[col] = JSON.stringify(val);
            } else {
              copy[col] = val;
            }
          }
          return copy;
        });
      }

      res.json({
        success: true,
        data: {
          tables,
          selectedTable,
          exactCount,
          columns,
          rows,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
