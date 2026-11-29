import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import request from 'supertest';
import { startEmbeddedPostgres, ensureSeeded, EmbeddedPgHandle } from '../src/lib/pglite-server';
import { generateDynamicCode, hashAttendanceCode, verifyAttendanceCodeHash } from '../src/lib/crypto';
import type { Express } from 'express';

describe('RYMEC AttendX Backend & PostgreSQL Integration Suite', () => {
  let pg: EmbeddedPgHandle;
  let app: Express;
  let adminToken = '';
  let facultyToken = '';
  let studentToken = '';
  let student2Token = '';
  let deptAdminToken = '';

  beforeAll(async () => {
    pg = await startEmbeddedPostgres({ dataDir: 'memory://', port: 0 });
    process.env.DATABASE_URL = pg.databaseUrl;
    await ensureSeeded(pg.databaseUrl);

    const { createApp } = await import('../src/app');
    app = createApp();
  });

  afterAll(async () => {
    const { prisma } = await import('../src/lib/prisma');
    await prisma.$disconnect();
    await pg.stop();
  });

  it('generates valid 6-char A-Z0-9 codes and verifies HMAC hashes safely', () => {
    const code = generateDynamicCode(6);
    expect(code).toMatch(/^[A-Z0-9]{6}$/);
    const hash = hashAttendanceCode(code, 'sess-123');
    expect(hash).not.toContain(code);
    expect(verifyAttendanceCodeHash(code, 'sess-123', hash)).toBe(true);
    expect(verifyAttendanceCodeHash('ZZZZZZ', 'sess-123', hash)).toBe(false);
  });

  it('authenticates Admin, Dept Admin, Faculty, and Students via JWT', async () => {
    const login = async (email: string) => {
      const res = await request(app).post('/api/auth/login').send({
        email,
        password: 'AttendX@2026',
      });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      return res.body.data.token as string;
    };

    adminToken = await login('admin@rymec.edu.in');
    deptAdminToken = await login('hod.cse@rymec.edu.in');
    facultyToken = await login('prof.ananya@rymec.edu.in');
    studentToken = await login('student@rymec.edu.in');
    student2Token = await login('priya@rymec.edu.in');

    expect(adminToken).toBeTruthy();
    expect(deptAdminToken).toBeTruthy();
  });

  it('enforces end-to-end attendance, anti-proxy, approval, finalization & appeal workflow', async () => {
    // 1. Fetch faculty scheduled session
    const sessRes = await request(app)
      .get('/api/sessions')
      .set('Authorization', `Bearer ${facultyToken}`);
    expect(sessRes.status).toBe(200);
    const liveSession = sessRes.body.data.find((s: { status: string }) => s.status === 'SCHEDULED');
    expect(liveSession).toBeTruthy();
    const sessionId = liveSession.id as string;

    // 2. Student cannot generate code (RBAC 403)
    const forbiddenCode = await request(app)
      .post(`/api/sessions/${sessionId}/generate-code`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({});
    expect(forbiddenCode.status).toBe(403);

    // 3. Faculty starts session & generates 6-char dynamic code
    const startRes = await request(app)
      .post(`/api/sessions/${sessionId}/start`)
      .set('Authorization', `Bearer ${facultyToken}`);
    expect(startRes.status).toBe(200);

    const codeRes = await request(app)
      .post(`/api/sessions/${sessionId}/generate-code`)
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({});
    expect(codeRes.status).toBe(200);
    const rawCode = codeRes.body.data.code as string;
    expect(rawCode).toMatch(/^[A-Z0-9]{6}$/);

    // 4. Student sessions endpoint NEVER exposes the raw code
    const studentSess = await request(app)
      .get('/api/sessions')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(JSON.stringify(studentSess.body)).not.toContain(rawCode);

    // 5. Invalid code is rejected with 400
    const badSubmit = await request(app)
      .post(`/api/sessions/${sessionId}/submit-code`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ code: '000000', deviceFingerprint: 'dev-fp-3vc24cs001-pixel9' });
    expect(badSubmit.status).toBe(400);

    // 6. Student 1 submits valid code -> creates PENDING request (NOT PRESENT)
    const submit1 = await request(app)
      .post(`/api/sessions/${sessionId}/submit-code`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ code: rawCode, deviceFingerprint: 'dev-fp-3vc24cs001-pixel9' });
    expect(submit1.status).toBe(201);
    expect(submit1.body.data.status).toBe('PENDING');

    // 7. Duplicate submission rejected with 409
    const dupSubmit = await request(app)
      .post(`/api/sessions/${sessionId}/submit-code`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ code: rawCode, deviceFingerprint: 'dev-fp-3vc24cs001-pixel9' });
    expect(dupSubmit.status).toBe(409);

    // 8. Student 2 submits using Student 1's device fingerprint -> triggers SHARED_DEVICE ProxyAlert
    const submit2 = await request(app)
      .post(`/api/sessions/${sessionId}/submit-code`)
      .set('Authorization', `Bearer ${student2Token}`)
      .send({ code: rawCode, deviceFingerprint: 'dev-fp-3vc24cs001-pixel9' });
    expect(submit2.status).toBe(201);
    expect(submit2.body.data.status).toBe('PENDING');

    // 9. Faculty opens Approval Center and inspects roster + alerts
    const centerRes = await request(app)
      .get(`/api/sessions/${sessionId}/approval-center`)
      .set('Authorization', `Bearer ${facultyToken}`);
    expect(centerRes.status).toBe(200);
    expect(centerRes.body.data.stats.totalEnrolled).toBe(12);
    expect(centerRes.body.data.stats.awaitingApproval).toBe(2);
    expect(centerRes.body.data.proxyAlerts.length).toBeGreaterThanOrEqual(1);

    const st1Row = centerRes.body.data.roster.find((r: { usn: string }) => r.usn === '3VC24CS001');
    const st2Row = centerRes.body.data.roster.find((r: { usn: string }) => r.usn === '3VC24CS002');

    // 10. Faculty cannot finalize while PENDING requests remain
    const earlyFinalize = await request(app)
      .post(`/api/sessions/${sessionId}/finalize`)
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({});
    expect(earlyFinalize.status).toBe(400);

    // 11. Faculty approves Student 1, rejects Student 2 with reason
    const rev1 = await request(app)
      .post(`/api/sessions/${sessionId}/review`)
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({ studentId: st1Row.studentId, decision: 'APPROVE' });
    expect(rev1.status).toBe(200);

    const rev2 = await request(app)
      .post(`/api/sessions/${sessionId}/review`)
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({
        studentId: st2Row.studentId,
        decision: 'REJECT',
        reason: 'Shared device detected and absent in classroom row',
        flagSuspectedProxy: true,
      });
    expect(rev2.status).toBe(200);

    // 12. Faculty finalizes session -> remaining 10 non-submitters marked ABSENT
    const finalizeRes = await request(app)
      .post(`/api/sessions/${sessionId}/finalize`)
      .set('Authorization', `Bearer ${facultyToken}`)
      .send({});
    expect(finalizeRes.status).toBe(200);
    expect(finalizeRes.body.data.status).toBe('FINALIZED');

    // 13. Student 2 views incident & submits appeal -> Dept Admin approves appeal
    const st2Dash = await request(app)
      .get('/api/student/dashboard')
      .set('Authorization', `Bearer ${student2Token}`);
    expect(st2Dash.status).toBe(200);
    const incident = st2Dash.body.data.incidents[0];
    expect(incident).toBeTruthy();

    const appealRes = await request(app)
      .post('/api/student/appeals')
      .set('Authorization', `Bearer ${student2Token}`)
      .send({
        incidentId: incident.id,
        statement: 'My phone battery died so I logged in briefly on my lab partner device.',
      });
    expect(appealRes.status).toBe(201);

    const decideAppeal = await request(app)
      .patch(`/api/integrity/appeals/${appealRes.body.data.id}`)
      .set('Authorization', `Bearer ${deptAdminToken}`)
      .send({
        status: 'APPROVED',
        decisionNotes: 'Verified with lab assistant presence log.',
      });
    expect(decideAppeal.status).toBe(200);

    // 14. Admin overview & Smart Attendance Simulator work with real data
    const overview = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(overview.status).toBe(200);
    expect(overview.body.data.kpis.totalStudents).toBeGreaterThanOrEqual(14);

    const sim = await request(app)
      .post('/api/student/simulator')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ attendNext: 3, missNext: 1, targetPct: 75 });
    expect(sim.status).toBe(200);
    expect(sim.body.data.projectedTotal).toBeGreaterThan(sim.body.data.currentTotal);
  });
});
