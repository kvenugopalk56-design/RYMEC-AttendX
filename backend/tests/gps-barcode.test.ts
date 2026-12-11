import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import type { Express } from 'express';
import { startEmbeddedPostgres, ensureSeeded, EmbeddedPgHandle } from '../src/lib/pglite-server';
import { haversineDistanceMeters } from '../src/lib/geo';

describe('GPS & College ID Barcode Attendance Integration Suite', () => {
  let pg: EmbeddedPgHandle;
  let app: Express;
  let adminToken = '';
  let facultyToken = '';
  let student1Token = '';
  let student2Token = '';
  let otherSectionStudentToken = '';
  let student1Id = '';
  let student2Id = '';
  let subjectId = '';
  let classroomId = '';

  beforeAll(async () => {
    pg = await startEmbeddedPostgres({ dataDir: 'memory://', port: 0 });
    process.env.DATABASE_URL = pg.databaseUrl;
    await ensureSeeded(pg.databaseUrl);

    const { prisma } = await import('../src/lib/prisma');
    const { createApp } = await import('../src/app');
    app = createApp();

    const login = async (email: string) => {
      const res = await request(app).post('/api/auth/login').send({
        email,
        password: 'AttendX@2026',
      });
      expect(res.status).toBe(200);
      return res.body.data.token as string;
    };

    adminToken = await login('admin@rymec.edu.in');
    facultyToken = await login('prof.ananya@rymec.edu.in');

    const cseDept = await prisma.department.findUniqueOrThrow({ where: { code: 'CSE' } });
    const sem5 = await prisma.semester.findUniqueOrThrow({ where: { label: 'Semester 5' } });
    const secA = await prisma.section.upsert({
      where: {
        name_departmentId_semesterId: {
          name: 'CSE-5A',
          departmentId: cseDept.id,
          semesterId: sem5.id,
        },
      },
      update: {},
      create: { name: 'CSE-5A', departmentId: cseDept.id, semesterId: sem5.id, roomDefault: 'AB-304' },
    });
    const secB = await prisma.section.upsert({
      where: {
        name_departmentId_semesterId: {
          name: 'CSE-5B',
          departmentId: cseDept.id,
          semesterId: sem5.id,
        },
      },
      update: {},
      create: { name: 'CSE-5B', departmentId: cseDept.id, semesterId: sem5.id, roomDefault: 'AB-305' },
    });

    const subject = await prisma.subject.findFirstOrThrow({
      where: { departmentId: cseDept.id, semesterId: sem5.id },
    });
    subjectId = subject.id;

    const studentRole = await prisma.role.findUniqueOrThrow({ where: { name: 'STUDENT' } });
    const passwordHash = await bcrypt.hash('AttendX@2026', 10);

    const createTestStudent = async (email: string, usn: string, name: string, sectionId: string, barcodeToken: string) => {
      const user = await prisma.user.create({
        data: {
          email,
          passwordHash,
          fullName: name,
          roleId: studentRole.id,
          departmentId: cseDept.id,
        },
      });
      const st = await prisma.student.create({
        data: {
          userId: user.id,
          usn,
          departmentId: cseDept.id,
          sectionId,
          batchYear: 2024,
          barcodeToken,
        },
      });
      await prisma.enrollment.create({
        data: { studentId: st.id, subjectId: subject.id, isActive: true },
      });
      return st;
    };

    const s1 = await createTestStudent('gps.s1@rymec.edu.in', '3VC22CS001', 'Aarav Sharma', secA.id, 'RYMEC-ID-3VC22CS001');
    const s2 = await createTestStudent('gps.s2@rymec.edu.in', '3VC22CS002', 'Diya Patel', secA.id, 'RYMEC-ID-3VC22CS002');
    await createTestStudent('gps.other@rymec.edu.in', '3VC22CS099', 'Kiran Rao', secB.id, 'RYMEC-ID-3VC22CS099');

    student1Id = s1.id;
    student2Id = s2.id;

    student1Token = await login('gps.s1@rymec.edu.in');
    student2Token = await login('gps.s2@rymec.edu.in');
    otherSectionStudentToken = await login('gps.other@rymec.edu.in');
  }, 30000);

  afterAll(async () => {
    const { prisma } = await import('../src/lib/prisma');
    await prisma.$disconnect();
    await pg.stop();
  });

  it('calculates accurate Haversine distance in metres', () => {
    const d0 = haversineDistanceMeters(15.1394, 76.9214, 15.1394, 76.9214);
    expect(d0).toBe(0);

    // ~111m per 0.001 degree latitude
    const dNorth = haversineDistanceMeters(15.1394, 76.9214, 15.1404, 76.9214);
    expect(dNorth).toBeGreaterThan(105);
    expect(dNorth).toBeLessThan(115);
  });

  it('manages classroom GPS geofences and student barcode assignments with duplicate checks', async () => {
    const createRoom = await request(app)
      .post('/api/admin/classrooms')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'TEST-LAB-1',
        building: 'Test Block',
        latitude: 15.1394,
        longitude: 76.9214,
        radiusMeters: 30,
      });
    expect(createRoom.status).toBe(201);
    classroomId = createRoom.body.data.id;

    // Duplicate classroom rejected
    const dupRoom = await request(app)
      .post('/api/admin/classrooms')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'TEST-LAB-1',
        building: 'Test Block',
        latitude: 15.1394,
        longitude: 76.9214,
        radiusMeters: 30,
      });
    expect(dupRoom.status).toBe(409);

    // Duplicate barcode rejected
    const dupBarcode = await request(app)
      .patch(`/api/admin/students/${student2Id}/barcode`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ barcodeToken: 'RYMEC-ID-3VC22CS001' });
    expect(dupBarcode.status).toBe(409);

    // Valid barcode update succeeds
    const okBarcode = await request(app)
      .patch(`/api/admin/students/${student2Id}/barcode`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ barcodeToken: 'RYMEC-ID-3VC22CS002-NEW' });
    expect(okBarcode.status).toBe(200);
  });

  it('handles GPS attendance end-to-end without faculty approval queue', async () => {
    const createRes = await request(app)
      .post('/api/sessions')
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({
        subjectId,
        branch: 'CSE',
        semester: 5,
        section: 'A',
        classroomId,
        room: 'TEST-LAB-1',
        attendanceMethod: 'GPS',
      });
    expect(createRes.status).toBe(201);
    const gpsSessionId = createRes.body.data.id as string;

    // Poor accuracy rejected
    const poorAcc = await request(app)
      .post(`/api/sessions/${gpsSessionId}/gps-attendance`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ latitude: 15.1394, longitude: 76.9214, accuracy: 45, timestamp: Date.now() });
    expect(poorAcc.status).toBe(400);
    expect(poorAcc.body.error.message).toBe('Unable to verify your location accurately. Please try again.');

    // Outside geofence rejected
    const outside = await request(app)
      .post(`/api/sessions/${gpsSessionId}/gps-attendance`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ latitude: 15.141, longitude: 76.9214, accuracy: 10, timestamp: Date.now() });
    expect(outside.status).toBe(400);
    expect(outside.body.error.message).toBe('You are outside the permitted classroom attendance area.');

    // Wrong section rejected
    const wrongSec = await request(app)
      .post(`/api/sessions/${gpsSessionId}/gps-attendance`)
      .set('Authorization', `Bearer ${otherSectionStudentToken}`)
      .send({ latitude: 15.1394, longitude: 76.9214, accuracy: 10, timestamp: Date.now() });
    expect(wrongSec.status).toBe(403);

    // Valid GPS submission -> auto-marked PRESENT directly
    const valid = await request(app)
      .post(`/api/sessions/${gpsSessionId}/gps-attendance`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ latitude: 15.13945, longitude: 76.92142, accuracy: 12, timestamp: Date.now() });
    expect(valid.status).toBe(201);
    expect(valid.body.data.status).toBe('PRESENT');
    expect(valid.body.data.method).toBe('GPS');

    // Duplicate GPS submission rejected
    const dup = await request(app)
      .post(`/api/sessions/${gpsSessionId}/gps-attendance`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ latitude: 15.13945, longitude: 76.92142, accuracy: 12, timestamp: Date.now() });
    expect(dup.status).toBe(409);
    expect(dup.body.error.message).toBe('Attendance already marked for this session.');

    // Cross-method duplicate (scanning barcode for student1 in same session) also blocked
    const crossDup = await request(app)
      .post(`/api/sessions/${gpsSessionId}/barcode-scan`)
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({ barcode: 'RYMEC-ID-3VC22CS001' });
    expect(crossDup.status).toBe(409);

    // Verify zero AttendanceRequest rows were created for GPS
    const { prisma } = await import('../src/lib/prisma');
    const reqCount = await prisma.attendanceRequest.count({ where: { sessionId: gpsSessionId } });
    expect(reqCount).toBe(0);

    // Finalize marks student2 ABSENT while preserving student1 PRESENT
    const fin = await request(app)
      .post(`/api/sessions/${gpsSessionId}/finalize`)
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({});
    expect(fin.status).toBe(200);

    const rec1 = await prisma.attendanceRecord.findUnique({
      where: { sessionId_studentId: { sessionId: gpsSessionId, studentId: student1Id } },
    });
    const rec2 = await prisma.attendanceRecord.findUnique({
      where: { sessionId_studentId: { sessionId: gpsSessionId, studentId: student2Id } },
    });
    expect(rec1?.status).toBe('PRESENT');
    expect(rec1?.method).toBe('GPS');
    expect(rec2?.status).toBe('ABSENT');
  });

  it('handles College ID Barcode attendance end-to-end', async () => {
    const createRes = await request(app)
      .post('/api/sessions')
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({
        subjectId,
        branch: 'CSE',
        semester: 5,
        section: 'A',
        room: 'AB-304',
        attendanceMethod: 'BARCODE_SCAN',
      });
    expect(createRes.status).toBe(201);
    const barcodeSessionId = createRes.body.data.id as string;

    // Student cannot call barcode-scan
    const forbidden = await request(app)
      .post(`/api/sessions/${barcodeSessionId}/barcode-scan`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ barcode: 'RYMEC-ID-3VC22CS001' });
    expect(forbidden.status).toBe(403);

    // Unregistered barcode rejected
    const unknown = await request(app)
      .post(`/api/sessions/${barcodeSessionId}/barcode-scan`)
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({ barcode: 'UNKNOWN-999' });
    expect(unknown.status).toBe(404);

    // Wrong section barcode rejected
    const wrongSec = await request(app)
      .post(`/api/sessions/${barcodeSessionId}/barcode-scan`)
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({ barcode: 'RYMEC-ID-3VC22CS099' });
    expect(wrongSec.status).toBe(400);

    // Valid barcode scan marks PRESENT immediately
    const okScan = await request(app)
      .post(`/api/sessions/${barcodeSessionId}/barcode-scan`)
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({ barcode: 'RYMEC-ID-3VC22CS001' });
    expect(okScan.status).toBe(201);
    expect(okScan.body.data.status).toBe('PRESENT');
    expect(okScan.body.data.method).toBe('BARCODE');
    expect(okScan.body.data.usn).toBe('3VC22CS001');

    // Duplicate barcode scan rejected
    const dupScan = await request(app)
      .post(`/api/sessions/${barcodeSessionId}/barcode-scan`)
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({ barcode: 'RYMEC-ID-3VC22CS001' });
    expect(dupScan.status).toBe(409);
  });

  it('preserves existing 90s Dynamic Code attendance workflow', async () => {
    const createRes = await request(app)
      .post('/api/sessions')
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({
        subjectId,
        branch: 'CSE',
        semester: 5,
        section: 'A',
        room: 'AB-304',
        attendanceMethod: 'DYNAMIC_CODE',
      });
    expect(createRes.status).toBe(201);
    const dynSessionId = createRes.body.data.id as string;

    const codeRes = await request(app)
      .post(`/api/sessions/${dynSessionId}/generate-code`)
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({});
    expect(codeRes.status).toBe(200);
    const rawCode = codeRes.body.data.code as string;
    expect(rawCode).toMatch(/^[A-Z0-9]{6}$/);

    const submitRes = await request(app)
      .post(`/api/sessions/${dynSessionId}/submit-code`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ code: rawCode, deviceFingerprint: 'dev-gps-test-001' });
    expect(submitRes.status).toBe(201);
    expect(submitRes.body.data.status).toBe('PENDING');
  });
});
