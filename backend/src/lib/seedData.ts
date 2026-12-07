import { PrismaClient, RoleName } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { VTU_BRANCHES, VTU_SECTIONS, VTU_SUBJECTS } from './vtuCurriculum';

const DEMO_STUDENT_EMAILS = [
  'student@rymec.edu.in',
  'priya@rymec.edu.in',
  'rohan.patil@rymec.edu.in',
  'sneha.reddy@rymec.edu.in',
  'karthik.bhat@rymec.edu.in',
  'meera.iyer@rymec.edu.in',
  'arjun.gowda@rymec.edu.in',
  'divya.kulkarni@rymec.edu.in',
  'nikhil.joshi@rymec.edu.in',
  'anusha.shetty@rymec.edu.in',
  'siddharth.rao@rymec.edu.in',
  'tanvi.desai@rymec.edu.in',
  'varun.verma@rymec.edu.in',
  'isha.menon@rymec.edu.in',
];

export async function runSeed(prisma: PrismaClient) {
  console.log('🧹 Purging raw demo data and syncing VTU Engineering Scheme...');

  // 1. Clean all raw demo telemetry, sessions, records, incidents, alerts, and notifications
  await Promise.all([
    prisma.attendanceRecord.deleteMany({}),
    prisma.attendanceRequest.deleteMany({}),
    prisma.attendanceEntryLog.deleteMany({}),
    prisma.attendanceCode.deleteMany({}),
    prisma.verificationLog.deleteMany({}),
    prisma.proxyAlert.deleteMany({}),
    prisma.studentAppeal.deleteMany({}),
    prisma.attendanceIncident.deleteMany({}),
    prisma.timetable.deleteMany({}),
    prisma.notification.deleteMany({}),
    prisma.auditLog.deleteMany({}),
  ]);
  await prisma.classSession.deleteMany({});

  // Remove dummy seeded student accounts (preserve any real self-registered students)
  await prisma.user.deleteMany({
    where: { email: { in: DEMO_STUDENT_EMAILS } },
  });

  // Remove old placeholder demo subjects and legacy AIDS subjects
  await prisma.subject.deleteMany({
    where: {
      OR: [
        { code: { in: ['22CS501', '22CS502', '22CS503', '22CS504'] } },
        { department: { code: 'AIDS' } },
      ],
    },
  });

  // 2. Ensure Roles
  const roleDefs = [
    { name: RoleName.ADMIN, description: 'Institution Super Administrator' },
    { name: RoleName.DEPT_ADMIN, description: 'Department Administrator / HOD' },
    { name: RoleName.FACULTY, description: 'Teaching Faculty Member' },
    { name: RoleName.STUDENT, description: 'Enrolled College Student' },
  ];

  const roles: Record<RoleName, string> = {} as Record<RoleName, string>;
  for (const r of roleDefs) {
    const role = await prisma.role.upsert({
      where: { name: r.name },
      update: { description: r.description },
      create: { name: r.name, description: r.description },
    });
    roles[r.name] = role.id;
  }

  // 3. Upsert all 7 VTU Engineering Branches & Attendance Policies
  const deptMap = new Map<string, string>();
  for (const b of VTU_BRANCHES) {
    const dept = await prisma.department.upsert({
      where: { code: b.code },
      update: { name: b.name, building: b.building },
      create: { code: b.code, name: b.name, building: b.building },
    });
    deptMap.set(b.code, dept.id);

    await prisma.attendancePolicy.upsert({
      where: { departmentId: dept.id },
      update: {},
      create: {
        departmentId: dept.id,
        minAttendancePct: 75.0,
        codeValiditySeconds: 90,
        finalWindowMinutes: 10,
        enforceFinalWindow: false,
        maxDevicesPerStudent: 1,
        requireDeviceApproval: true,
        escalateAfterConfirmedCount: 2,
        autoEmailParentOnWarning: false,
        allowedWifiSubnets: ['10.20.', '192.168.', '127.0.', '::1'],
      },
    });
  }

  // 4. Upsert Canonical Semesters 1..8 (and migrate any old "Semester 5 (2026-27)" students cleanly)
  const semMap = new Map<number, string>();
  const year = new Date().getFullYear();
  for (let num = 1; num <= 8; num++) {
    const sem = await prisma.semester.upsert({
      where: { label: `Semester ${num}` },
      update: { number: num, isCurrent: true },
      create: {
        number: num,
        label: `Semester ${num}`,
        startDate: new Date(year, 0, 1),
        endDate: new Date(year, 11, 31),
        isCurrent: true,
      },
    });
    semMap.set(num, sem.id);
  }

  // Migrate any legacy AIDS department / students / sections cleanly to DS (Data Science)
  const legacyAids = await prisma.department.findUnique({ where: { code: 'AIDS' } });
  const dsDeptId = deptMap.get('DS')!;
  if (legacyAids) {
    await prisma.student.updateMany({
      where: { departmentId: legacyAids.id },
      data: { departmentId: dsDeptId },
    });
    await prisma.faculty.updateMany({
      where: { departmentId: legacyAids.id },
      data: { departmentId: dsDeptId },
    });
    await prisma.user.updateMany({
      where: { departmentId: legacyAids.id },
      data: { departmentId: dsDeptId },
    });
    const legacyAidsSections = await prisma.section.findMany({
      where: { departmentId: legacyAids.id },
      include: { students: true },
    });
    for (const lSec of legacyAidsSections) {
      const targetName = lSec.name.replace(/^AIDS-/, 'DS-');
      const targetSec = await prisma.section.upsert({
        where: {
          name_departmentId_semesterId: {
            name: targetName,
            departmentId: dsDeptId,
            semesterId: lSec.semesterId,
          },
        },
        update: {},
        create: {
          name: targetName,
          departmentId: dsDeptId,
          semesterId: lSec.semesterId,
          roomDefault: lSec.roomDefault || 'RD-301',
        },
      });
      if (lSec.students.length > 0) {
        await prisma.student.updateMany({
          where: { sectionId: lSec.id },
          data: { sectionId: targetSec.id },
        });
      }
      await prisma.section.delete({ where: { id: lSec.id } });
    }
    await prisma.attendancePolicy.deleteMany({ where: { departmentId: legacyAids.id } });
    await prisma.department.delete({ where: { id: legacyAids.id } });
  }

  // Migrate any real students on legacy "Semester 5 (2026-27)" sections to canonical "Semester 5"
  const legacySem = await prisma.semester.findUnique({ where: { label: 'Semester 5 (2026-27)' } });
  const canonicalSem5Id = semMap.get(5)!;
  if (legacySem) {
    const legacySections = await prisma.section.findMany({
      where: { semesterId: legacySem.id },
      include: { students: true },
    });
    for (const lSec of legacySections) {
      const targetSec = await prisma.section.upsert({
        where: {
          name_departmentId_semesterId: {
            name: lSec.name,
            departmentId: lSec.departmentId,
            semesterId: canonicalSem5Id,
          },
        },
        update: {},
        create: {
          name: lSec.name,
          departmentId: lSec.departmentId,
          semesterId: canonicalSem5Id,
          roomDefault: lSec.roomDefault || 'AB-304',
        },
      });
      if (lSec.students.length > 0) {
        await prisma.student.updateMany({
          where: { sectionId: lSec.id },
          data: { sectionId: targetSec.id },
        });
      }
      await prisma.section.delete({ where: { id: lSec.id } });
    }
    await prisma.semester.delete({ where: { id: legacySem.id } });
  }

  // 5. Batch-create Sections (A, B, C, D) for every Branch x Semester (7 x 8 x 4 = 224 sections)
  const sectionRows: Array<{ name: string; departmentId: string; semesterId: string; roomDefault: string }> = [];
  for (const b of VTU_BRANCHES) {
    const departmentId = deptMap.get(b.code)!;
    for (let semNum = 1; semNum <= 8; semNum++) {
      const semesterId = semMap.get(semNum)!;
      for (const secLetter of VTU_SECTIONS) {
        sectionRows.push({
          name: `${b.code}-${semNum}${secLetter}`,
          departmentId,
          semesterId,
          roomDefault: `${b.code.slice(0, 2)}-${semNum}0${VTU_SECTIONS.indexOf(secLetter) + 1}`,
        });
      }
    }
  }
  await prisma.section.createMany({
    data: sectionRows,
    skipDuplicates: true,
  });

  // 6. Seed Faculty & Institutional Admin Accounts (no demo OTP required for staff login)
  const passwordHash = await bcrypt.hash('AttendX@2026', 10);
  const cseId = deptMap.get('CSE')!;

  await prisma.user.upsert({
    where: { email: 'admin@rymec.edu.in' },
    update: {},
    create: {
      email: 'admin@rymec.edu.in',
      passwordHash,
      fullName: 'Dr. Rajeshwar Deshmukh',
      phone: '+91-9845000001',
      roleId: roles[RoleName.ADMIN],
    },
  });

  await prisma.user.upsert({
    where: { email: 'hod.cse@rymec.edu.in' },
    update: {},
    create: {
      email: 'hod.cse@rymec.edu.in',
      passwordHash,
      fullName: 'Dr. Kavitha Murthy (HOD CSE)',
      phone: '+91-9845000002',
      roleId: roles[RoleName.DEPT_ADMIN],
      departmentId: cseId,
    },
  });

  const facultyDefs = [
    { email: 'prof.ananya@rymec.edu.in', name: 'Dr. Ananya Rao', code: 'RYMEC-FAC-101', branch: 'CSE', designation: 'Associate Professor', phone: '+91-9845000011' },
    { email: 'prof.vikram@rymec.edu.in', name: 'Prof. Vikram Kulkarni', code: 'RYMEC-FAC-102', branch: 'CSE', designation: 'Assistant Professor', phone: '+91-9845000012' },
    { email: 'prof.suresh@rymec.edu.in', name: 'Dr. Suresh V', code: 'RYMEC-FAC-103', branch: 'ECE', designation: 'Professor', phone: '+91-9845000013' },
    { email: 'prof.meenakshi@rymec.edu.in', name: 'Prof. Meenakshi Patil', code: 'RYMEC-FAC-104', branch: 'ISE', designation: 'Associate Professor', phone: '+91-9845000014' },
  ];

  let defaultFacultyId: string | null = null;
  for (const f of facultyDefs) {
    const deptId = deptMap.get(f.branch) ?? cseId;
    const fUser = await prisma.user.upsert({
      where: { email: f.email },
      update: {},
      create: {
        email: f.email,
        passwordHash,
        fullName: f.name,
        phone: f.phone,
        roleId: roles[RoleName.FACULTY],
        departmentId: deptId,
      },
    });
    const fac = await prisma.faculty.upsert({
      where: { userId: fUser.id },
      update: {},
      create: {
        userId: fUser.id,
        employeeCode: f.code,
        departmentId: deptId,
        designation: f.designation,
      },
    });
    if (!defaultFacultyId) defaultFacultyId = fac.id;
  }

  // 7. Batch-insert ALL VTU 2022 Scheme Engineering Subjects
  const subjectRows = VTU_SUBJECTS.map((sub) => ({
    code: sub.code,
    name: sub.name,
    scheme: sub.scheme,
    credits: sub.credits,
    departmentId: deptMap.get(sub.branch)!,
    semesterId: semMap.get(sub.semester)!,
    primaryFacultyId: defaultFacultyId,
    minAttendancePct: 75.0,
  }));

  for (let i = 0; i < subjectRows.length; i += 50) {
    await prisma.subject.createMany({
      data: subjectRows.slice(i, i + 50),
      skipDuplicates: true,
    });
  }

  // 8. Seed default RYMEC classrooms with GPS coordinates
  const defaultClassrooms = [
    { name: 'AB-304', building: 'Academic Block', latitude: 15.1394, longitude: 76.9214, radiusMeters: 30 },
    { name: 'AB-305', building: 'Academic Block', latitude: 15.1395, longitude: 76.9215, radiusMeters: 30 },
    { name: 'AB-306', building: 'Academic Block', latitude: 15.1396, longitude: 76.9216, radiusMeters: 30 },
    { name: 'CS-LAB-1', building: 'CSE Innovation Center', latitude: 15.1398, longitude: 76.9218, radiusMeters: 35 },
    { name: 'EC-201', building: 'Electronics Block', latitude: 15.1391, longitude: 76.9211, radiusMeters: 30 },
  ];
  for (const room of defaultClassrooms) {
    await prisma.classroom.upsert({
      where: { name: room.name },
      update: {},
      create: room,
    });
  }

  // 9. Auto-enroll any existing real students into their matching VTU subjects
  const existingStudents = await prisma.student.findMany({
    include: { section: true },
  });
  for (const st of existingStudents) {
    const matchingSubjects = await prisma.subject.findMany({
      where: { departmentId: st.departmentId, semesterId: st.section.semesterId },
      select: { id: true },
    });
    if (matchingSubjects.length > 0) {
      await prisma.enrollment.createMany({
        data: matchingSubjects.map((s) => ({
          studentId: st.id,
          subjectId: s.id,
          isActive: true,
        })),
        skipDuplicates: true,
      });
    }
  }

  console.log(`✅ VTU curriculum synced (${subjectRows.length} subjects, ${sectionRows.length} sections). Preserved ${existingStudents.length} real registered student(s).`);
}
