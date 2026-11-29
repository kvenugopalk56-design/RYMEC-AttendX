"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.runSeed = runSeed;
const client_1 = require("@prisma/client");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const crypto_1 = __importDefault(require("crypto"));
async function runSeed(prisma) {
    console.log('🌱 Seeding RYMEC AttendX PostgreSQL database...');
    const passwordHash = await bcryptjs_1.default.hash('AttendX@2026', 10);
    // 1. Roles
    const roleDefs = [
        { name: client_1.RoleName.ADMIN, description: 'Institution Super Administrator' },
        { name: client_1.RoleName.DEPT_ADMIN, description: 'Department Administrator / HOD' },
        { name: client_1.RoleName.FACULTY, description: 'Teaching Faculty Member' },
        { name: client_1.RoleName.STUDENT, description: 'Enrolled College Student' },
    ];
    const roles = {};
    for (const r of roleDefs) {
        const role = await prisma.role.upsert({
            where: { name: r.name },
            update: { description: r.description },
            create: { name: r.name, description: r.description },
        });
        roles[r.name] = role.id;
    }
    // 2. Departments
    const cse = await prisma.department.upsert({
        where: { code: 'CSE' },
        update: {},
        create: { code: 'CSE', name: 'Computer Science & Engineering', building: 'Aryabhatta Block' },
    });
    const ece = await prisma.department.upsert({
        where: { code: 'ECE' },
        update: {},
        create: { code: 'ECE', name: 'Electronics & Communication', building: 'Visvesvaraya Block' },
    });
    await prisma.department.upsert({
        where: { code: 'ISE' },
        update: {},
        create: { code: 'ISE', name: 'Information Science & Engineering', building: 'Turing Wing' },
    });
    // 3. Policies
    await prisma.attendancePolicy.upsert({
        where: { departmentId: cse.id },
        update: {},
        create: {
            departmentId: cse.id,
            minAttendancePct: 75.0,
            codeValiditySeconds: 90,
            finalWindowMinutes: 10,
            enforceFinalWindow: false, // Allows testing anytime while tracking final-10-min compliance
            maxDevicesPerStudent: 1,
            requireDeviceApproval: true,
            escalateAfterConfirmedCount: 2,
            autoEmailParentOnWarning: false,
            allowedWifiSubnets: ['10.20.', '192.168.', '127.0.', '::1'],
        },
    });
    // 4. Semesters
    const sem5 = await prisma.semester.upsert({
        where: { label: 'Semester 5 (2026-27)' },
        update: { isCurrent: true },
        create: {
            number: 5,
            label: 'Semester 5 (2026-27)',
            startDate: new Date('2026-08-01T00:00:00Z'),
            endDate: new Date('2026-12-20T00:00:00Z'),
            isCurrent: true,
        },
    });
    // 5. Sections
    const secCse5A = await prisma.section.upsert({
        where: { name_departmentId_semesterId: { name: 'CSE-5A', departmentId: cse.id, semesterId: sem5.id } },
        update: {},
        create: { name: 'CSE-5A', departmentId: cse.id, semesterId: sem5.id, roomDefault: 'AB-304' },
    });
    const secCse5B = await prisma.section.upsert({
        where: { name_departmentId_semesterId: { name: 'CSE-5B', departmentId: cse.id, semesterId: sem5.id } },
        update: {},
        create: { name: 'CSE-5B', departmentId: cse.id, semesterId: sem5.id, roomDefault: 'AB-305' },
    });
    await prisma.section.upsert({
        where: { name_departmentId_semesterId: { name: 'ECE-5A', departmentId: ece.id, semesterId: sem5.id } },
        update: {},
        create: { name: 'ECE-5A', departmentId: ece.id, semesterId: sem5.id, roomDefault: 'VB-201' },
    });
    // 6. Core Users: Admin, Dept Admin, Faculty
    const adminUser = await prisma.user.upsert({
        where: { email: 'admin@rymec.edu.in' },
        update: {},
        create: {
            email: 'admin@rymec.edu.in',
            passwordHash,
            fullName: 'Dr. Rajeshwar Deshmukh',
            phone: '+91-9845000001',
            roleId: roles[client_1.RoleName.ADMIN],
        },
    });
    const deptAdminUser = await prisma.user.upsert({
        where: { email: 'hod.cse@rymec.edu.in' },
        update: {},
        create: {
            email: 'hod.cse@rymec.edu.in',
            passwordHash,
            fullName: 'Dr. Kavitha Murthy (HOD CSE)',
            phone: '+91-9845000002',
            roleId: roles[client_1.RoleName.DEPT_ADMIN],
            departmentId: cse.id,
        },
    });
    const fac1User = await prisma.user.upsert({
        where: { email: 'prof.ananya@rymec.edu.in' },
        update: {},
        create: {
            email: 'prof.ananya@rymec.edu.in',
            passwordHash,
            fullName: 'Dr. Ananya Rao',
            phone: '+91-9845000011',
            roleId: roles[client_1.RoleName.FACULTY],
            departmentId: cse.id,
        },
    });
    const fac2User = await prisma.user.upsert({
        where: { email: 'prof.vikram@rymec.edu.in' },
        update: {},
        create: {
            email: 'prof.vikram@rymec.edu.in',
            passwordHash,
            fullName: 'Prof. Vikram Kulkarni',
            phone: '+91-9845000012',
            roleId: roles[client_1.RoleName.FACULTY],
            departmentId: cse.id,
        },
    });
    const fac1 = await prisma.faculty.upsert({
        where: { userId: fac1User.id },
        update: {},
        create: {
            userId: fac1User.id,
            employeeCode: 'RYMEC-FAC-101',
            departmentId: cse.id,
            designation: 'Associate Professor',
        },
    });
    const fac2 = await prisma.faculty.upsert({
        where: { userId: fac2User.id },
        update: {},
        create: {
            userId: fac2User.id,
            employeeCode: 'RYMEC-FAC-102',
            departmentId: cse.id,
            designation: 'Assistant Professor',
        },
    });
    // 7. Subjects
    const subMl = await prisma.subject.upsert({
        where: { code: '22CS501' },
        update: {},
        create: {
            code: '22CS501',
            name: 'Machine Learning & Pattern Recognition',
            credits: 4,
            departmentId: cse.id,
            semesterId: sem5.id,
            primaryFacultyId: fac1.id,
            minAttendancePct: 75,
        },
    });
    const subDs = await prisma.subject.upsert({
        where: { code: '22CS502' },
        update: {},
        create: {
            code: '22CS502',
            name: 'Distributed Systems & Cloud Architecture',
            credits: 4,
            departmentId: cse.id,
            semesterId: sem5.id,
            primaryFacultyId: fac2.id,
            minAttendancePct: 75,
        },
    });
    const subCd = await prisma.subject.upsert({
        where: { code: '22CS503' },
        update: {},
        create: {
            code: '22CS503',
            name: 'Compiler Design & Automata',
            credits: 3,
            departmentId: cse.id,
            semesterId: sem5.id,
            primaryFacultyId: fac1.id,
            minAttendancePct: 75,
        },
    });
    const subSec = await prisma.subject.upsert({
        where: { code: '22CS504' },
        update: {},
        create: {
            code: '22CS504',
            name: 'Network Security & Cryptography',
            credits: 4,
            departmentId: cse.id,
            semesterId: sem5.id,
            primaryFacultyId: fac2.id,
            minAttendancePct: 75,
        },
    });
    // 8. Students (12 in CSE-5A, 2 in CSE-5B)
    const studentRoster = [
        { usn: '3VC24CS001', email: 'student@rymec.edu.in', name: 'Aarav Sharma', sec: secCse5A.id, device: 'dev-fp-3vc24cs001-pixel9' },
        { usn: '3VC24CS002', email: 'priya@rymec.edu.in', name: 'Priya Nair', sec: secCse5A.id, device: 'dev-fp-3vc24cs002-iphone16' },
        { usn: '3VC24CS003', email: 'rohan.patil@rymec.edu.in', name: 'Rohan Patil', sec: secCse5A.id, device: 'dev-fp-3vc24cs003-oneplus12' },
        { usn: '3VC24CS004', email: 'sneha.reddy@rymec.edu.in', name: 'Sneha Reddy', sec: secCse5A.id, device: 'dev-fp-3vc24cs004-galaxy24' },
        { usn: '3VC24CS005', email: 'karthik.bhat@rymec.edu.in', name: 'Karthik Bhat', sec: secCse5A.id, device: 'dev-fp-3vc24cs005-nothing2' },
        { usn: '3VC24CS006', email: 'meera.iyer@rymec.edu.in', name: 'Meera Iyer', sec: secCse5A.id, device: 'dev-fp-3vc24cs006-iphone15' },
        { usn: '3VC24CS007', email: 'arjun.gowda@rymec.edu.in', name: 'Arjun Gowda', sec: secCse5A.id, device: 'dev-fp-3vc24cs007-redmi13' },
        { usn: '3VC24CS008', email: 'divya.kulkarni@rymec.edu.in', name: 'Divya Kulkarni', sec: secCse5A.id, device: 'dev-fp-3vc24cs008-moto50' },
        { usn: '3VC24CS009', email: 'nikhil.joshi@rymec.edu.in', name: 'Nikhil Joshi', sec: secCse5A.id, device: 'dev-fp-3vc24cs009-poco6' },
        { usn: '3VC24CS010', email: 'anusha.shetty@rymec.edu.in', name: 'Anusha Shetty', sec: secCse5A.id, device: 'dev-fp-3vc24cs010-iphone14' },
        { usn: '3VC24CS011', email: 'siddharth.rao@rymec.edu.in', name: 'Siddharth Rao', sec: secCse5A.id, device: 'dev-fp-3vc24cs011-pixel8' },
        { usn: '3VC24CS012', email: 'tanvi.desai@rymec.edu.in', name: 'Tanvi Desai', sec: secCse5A.id, device: 'dev-fp-3vc24cs012-galaxy23' },
        { usn: '3VC24CS013', email: 'varun.verma@rymec.edu.in', name: 'Varun Verma', sec: secCse5B.id, device: 'dev-fp-3vc24cs013-oneplus11' },
        { usn: '3VC24CS014', email: 'isha.menon@rymec.edu.in', name: 'Isha Menon', sec: secCse5B.id, device: 'dev-fp-3vc24cs014-iphone15p' },
    ];
    const createdStudents = [];
    for (const s of studentRoster) {
        const user = await prisma.user.upsert({
            where: { email: s.email },
            update: {},
            create: {
                email: s.email,
                passwordHash,
                fullName: s.name,
                phone: '+91-98451' + s.usn.slice(-5),
                roleId: roles[client_1.RoleName.STUDENT],
                departmentId: cse.id,
            },
        });
        const student = await prisma.student.upsert({
            where: { usn: s.usn },
            update: {},
            create: {
                userId: user.id,
                usn: s.usn,
                departmentId: cse.id,
                sectionId: s.sec,
                batchYear: 2024,
                barcodeToken: `RYMEC-ID-${s.usn}`,
                parentEmail: `parent.${s.usn.toLowerCase()}@example.com`,
            },
        });
        await prisma.studentDevice.upsert({
            where: { studentId_deviceFingerprint: { studentId: student.id, deviceFingerprint: s.device } },
            update: {},
            create: {
                studentId: student.id,
                deviceFingerprint: s.device,
                deviceLabel: `${s.name.split(' ')[0]}'s Primary Smartphone`,
                platform: 'Android / iOS Mobile',
                status: client_1.DeviceStatus.ACTIVE,
                isPrimary: true,
                approvedByUserId: adminUser.id,
                lastSeenIp: '10.20.4.15',
            },
        });
        for (const subj of [subMl, subDs, subCd, subSec]) {
            await prisma.enrollment.upsert({
                where: { studentId_subjectId: { studentId: student.id, subjectId: subj.id } },
                update: {},
                create: { studentId: student.id, subjectId: subj.id, isActive: true },
            });
        }
        createdStudents.push({ id: student.id, userId: user.id, usn: s.usn, name: s.name, secId: s.sec, device: s.device });
    }
    // 9. Timetable entries across the week (ensure today always has classes!)
    const existingTt = await prisma.timetable.count();
    let ttMlTodayId = '';
    let ttDsTodayId = '';
    if (existingTt === 0) {
        const todayDow = new Date().getDay() === 0 ? 1 : new Date().getDay(); // 1..6 (if Sunday, use 1)
        const scheduleDefs = [
            { subjectId: subMl.id, facultyId: fac1.id, sectionId: secCse5A.id, dayOfWeek: todayDow, startTime: '09:00', endTime: '10:00', room: 'AB-304' },
            { subjectId: subDs.id, facultyId: fac2.id, sectionId: secCse5A.id, dayOfWeek: todayDow, startTime: '11:00', endTime: '12:00', room: 'AB-304' },
            { subjectId: subCd.id, facultyId: fac1.id, sectionId: secCse5A.id, dayOfWeek: todayDow, startTime: '14:00', endTime: '15:00', room: 'AB-302' },
            { subjectId: subSec.id, facultyId: fac2.id, sectionId: secCse5A.id, dayOfWeek: ((todayDow % 6) + 1), startTime: '10:00', endTime: '11:00', room: 'AB-304' },
            { subjectId: subMl.id, facultyId: fac1.id, sectionId: secCse5B.id, dayOfWeek: todayDow, startTime: '10:00', endTime: '11:00', room: 'AB-305' },
        ];
        for (let i = 0; i < scheduleDefs.length; i++) {
            const tt = await prisma.timetable.create({
                data: { ...scheduleDefs[i], semesterId: sem5.id },
            });
            if (i === 0)
                ttMlTodayId = tt.id;
            if (i === 1)
                ttDsTodayId = tt.id;
        }
    }
    else {
        const firstTt = await prisma.timetable.findFirst({ where: { subjectId: subMl.id, sectionId: secCse5A.id } });
        const secondTt = await prisma.timetable.findFirst({ where: { subjectId: subDs.id, sectionId: secCse5A.id } });
        ttMlTodayId = firstTt?.id || '';
        ttDsTodayId = secondTt?.id || '';
    }
    // 10. Historical finalized sessions & attendance records for realistic analytics + calendar
    const existingSessions = await prisma.classSession.count();
    if (existingSessions === 0) {
        const cse5aStudents = createdStudents.filter((s) => s.secId === secCse5A.id);
        const now = new Date();
        const pastConfigs = [
            { daysAgo: 18, subjectId: subMl.id, facultyId: fac1.id, topic: 'Supervised Learning & Bias-Variance Tradeoff' },
            { daysAgo: 15, subjectId: subDs.id, facultyId: fac2.id, topic: 'Vector Clocks & Lamport Timestamps' },
            { daysAgo: 13, subjectId: subMl.id, facultyId: fac1.id, topic: 'Support Vector Machines & Kernel Trick' },
            { daysAgo: 11, subjectId: subCd.id, facultyId: fac1.id, topic: 'LL(1) & LR(1) Parser Construction' },
            { daysAgo: 9, subjectId: subSec.id, facultyId: fac2.id, topic: 'Elliptic Curve Cryptography' },
            { daysAgo: 6, subjectId: subMl.id, facultyId: fac1.id, topic: 'Random Forests & Gradient Boosting' },
            { daysAgo: 4, subjectId: subDs.id, facultyId: fac2.id, topic: 'Raft Consensus & Leader Election' },
            { daysAgo: 2, subjectId: subCd.id, facultyId: fac1.id, topic: 'Three-Address Code Optimization' },
        ];
        let incidentSessionId = '';
        for (let idx = 0; idx < pastConfigs.length; idx++) {
            const cfg = pastConfigs[idx];
            const sDate = new Date(now);
            sDate.setDate(now.getDate() - cfg.daysAgo);
            sDate.setHours(9, 0, 0, 0);
            const sEnd = new Date(sDate.getTime() + 60 * 60 * 1000);
            const session = await prisma.classSession.create({
                data: {
                    subjectId: cfg.subjectId,
                    facultyId: cfg.facultyId,
                    sectionId: secCse5A.id,
                    sessionDate: sDate,
                    scheduledStart: sDate,
                    scheduledEnd: sEnd,
                    verificationOpensAt: new Date(sEnd.getTime() - 10 * 60 * 1000),
                    startedAt: sDate,
                    finalizedAt: sEnd,
                    room: 'AB-304',
                    topic: cfg.topic,
                    status: client_1.SessionStatus.FINALIZED,
                    barcodeRequired: true,
                    wifiSsidExpected: 'RYMEC-CAMPUS-5G',
                },
            });
            if (idx === 5)
                incidentSessionId = session.id;
            const codeHash = crypto_1.default.createHmac('sha256', 'rymec-attendx-dev-hmac-secret-2026').update(`HIST${idx}9`).digest('hex');
            const code = await prisma.attendanceCode.create({
                data: {
                    sessionId: session.id,
                    facultyId: cfg.facultyId,
                    codeHash,
                    issuedAt: new Date(sEnd.getTime() - 5 * 60 * 1000),
                    expiresAt: new Date(sEnd.getTime() - 3.5 * 60 * 1000),
                    isActive: false,
                    usageCount: cse5aStudents.length - 1,
                },
            });
            for (let sIdx = 0; sIdx < cse5aStudents.length; sIdx++) {
                const st = cse5aStudents[sIdx];
                // Give varied realistic attendance rates (student 6 has lower attendance ~62% for risk analytics)
                const isAbsent = (sIdx === 6 && idx % 3 !== 0) ||
                    (sIdx === 2 && idx === 5) || // Rohan Patil proxy incident in session 5
                    (sIdx === 8 && idx % 4 === 1) ||
                    (sIdx === 0 && idx === 1);
                await prisma.attendanceRequest.create({
                    data: {
                        sessionId: session.id,
                        studentId: st.id,
                        codeId: code.id,
                        status: isAbsent ? client_1.RequestStatus.REJECTED : client_1.RequestStatus.APPROVED,
                        submittedAt: new Date(sEnd.getTime() - (4 * 60 - sIdx * 3) * 1000),
                        deviceFingerprint: st.device,
                        deviceVerified: true,
                        entryBarcodeOk: !isAbsent,
                        networkVerified: !isAbsent,
                        ipAddress: `10.20.4.${20 + sIdx}`,
                        subnetPrefix: '10.20.4',
                        riskScore: isAbsent ? 0.78 : 0.08,
                        riskReasons: isAbsent ? ['Missing classroom barcode scan', 'External subnet change detected'] : [],
                        reviewedByFacultyId: cfg.facultyId,
                        reviewedAt: sEnd,
                        rejectionReason: isAbsent ? 'Not physically present during headcount verification' : null,
                    },
                });
                await prisma.attendanceRecord.create({
                    data: {
                        sessionId: session.id,
                        studentId: st.id,
                        status: isAbsent ? client_1.AttendanceStatus.ABSENT : client_1.AttendanceStatus.PRESENT,
                        markedAt: sEnd,
                        finalizedByFacultyId: cfg.facultyId,
                    },
                });
            }
        }
        // Create today's scheduled sessions ready for Faculty to start & run live demo!
        const todayStart = new Date();
        todayStart.setMinutes(todayStart.getMinutes() - 51); // Already in the final 10-minute window!
        const todayEnd = new Date(todayStart.getTime() + 60 * 60 * 1000);
        await prisma.classSession.create({
            data: {
                timetableId: ttMlTodayId || null,
                subjectId: subMl.id,
                facultyId: fac1.id,
                sectionId: secCse5A.id,
                sessionDate: new Date(),
                scheduledStart: todayStart,
                scheduledEnd: todayEnd,
                verificationOpensAt: new Date(todayEnd.getTime() - 10 * 60 * 1000),
                room: 'AB-304',
                topic: 'Neural Networks & Backpropagation (Live Lab)',
                status: client_1.SessionStatus.SCHEDULED,
                barcodeRequired: true,
                wifiSsidExpected: 'RYMEC-CAMPUS-5G',
                bleBeaconId: 'RYMEC-AB304-BLE-01',
            },
        });
        const laterStart = new Date();
        laterStart.setHours(laterStart.getHours() + 2, 0, 0, 0);
        const laterEnd = new Date(laterStart.getTime() + 60 * 60 * 1000);
        await prisma.classSession.create({
            data: {
                timetableId: ttDsTodayId || null,
                subjectId: subDs.id,
                facultyId: fac2.id,
                sectionId: secCse5A.id,
                sessionDate: new Date(),
                scheduledStart: laterStart,
                scheduledEnd: laterEnd,
                verificationOpensAt: new Date(laterEnd.getTime() - 10 * 60 * 1000),
                room: 'AB-304',
                topic: 'Byzantine Fault Tolerance & Paxos',
                status: client_1.SessionStatus.SCHEDULED,
                barcodeRequired: false,
                wifiSsidExpected: 'RYMEC-CAMPUS-5G',
            },
        });
        // Seed 1 confirmed proxy incident for Rohan Patil (3VC24CS003) in CS501 + 1 appeal for Aarav
        const rohan = cse5aStudents[2];
        const aarav = cse5aStudents[0];
        if (incidentSessionId && rohan) {
            await prisma.proxyAlert.create({
                data: {
                    sessionId: incidentSessionId,
                    studentId: rohan.id,
                    alertType: 'SHARED_DEVICE_SUBMISSION',
                    severity: client_1.AlertSeverity.HIGH,
                    confidenceScore: 0.89,
                    title: 'Multi-Account Device & Missing Entry Barcode',
                    explanation: 'Submission arrived from an unregistered IP subnet without prior classroom ID barcode scan.',
                    evidence: { expectedSubnet: '10.20.4.x', observedIp: '49.37.118.42', entryBarcodePresent: false },
                    mlSource: 'RULES_ENGINE',
                    isResolved: true,
                    resolvedByUserId: fac1User.id,
                    resolvedAt: new Date(),
                    resolutionNotes: 'Verified absent during classroom roll call.',
                },
            });
            await prisma.attendanceIncident.create({
                data: {
                    sessionId: incidentSessionId,
                    studentId: rohan.id,
                    subjectId: subMl.id,
                    createdByFacultyId: fac1.id,
                    status: client_1.IncidentStatus.CONFIRMED_PROXY,
                    escalationLevel: client_1.EscalationLevel.WARNING,
                    reason: 'Submitted dynamic code remotely; absent during physical verification',
                    evidenceSummary: { subnetMismatch: true, barcodeMissing: true },
                    facultyNotes: 'First confirmed incident recorded for 22CS501. Requires direct verification next class.',
                    reviewedByUserId: fac1User.id,
                    confirmedAt: new Date(),
                },
            });
        }
        if (incidentSessionId && aarav) {
            const aaravIncident = await prisma.attendanceIncident.create({
                data: {
                    sessionId: incidentSessionId,
                    studentId: aarav.id,
                    subjectId: subDs.id,
                    createdByFacultyId: fac2.id,
                    status: client_1.IncidentStatus.REJECTED_REQUEST,
                    escalationLevel: client_1.EscalationLevel.NONE,
                    reason: 'Late entry after barcode check window closed',
                    evidenceSummary: { note: 'Barcode check missed by 4 minutes' },
                },
            });
            await prisma.studentAppeal.create({
                data: {
                    incidentId: aaravIncident.id,
                    studentId: aarav.id,
                    statement: 'I was seated in the third row near the window; my phone switched to mobile data briefly.',
                    supportingNote: 'Lab assistant Mr. Suresh saw me enter at 11:03 AM.',
                    status: client_1.AppealStatus.PENDING,
                },
            });
        }
        // Seed notifications
        await prisma.notification.createMany({
            data: [
                {
                    userId: aarav.userId,
                    category: 'APPEAL_SUBMITTED',
                    title: 'Appeal Under Review',
                    message: 'Your attendance appeal for 22CS502 (Distributed Systems) has been logged for faculty review.',
                },
                {
                    userId: fac1User.id,
                    category: 'PRIOR_INCIDENT_ALERT',
                    title: 'Prior Subject Incident Notice',
                    message: 'Student 3VC24CS003 (Rohan Patil) has 1 confirmed integrity warning in 22CS501.',
                },
                {
                    userId: deptAdminUser.id,
                    category: 'SYSTEM_SUMMARY',
                    title: 'Weekly Integrity Digest',
                    message: '1 confirmed proxy warning and 1 pending student appeal in CSE Semester 5.',
                },
            ],
        });
        await prisma.auditLog.create({
            data: {
                userId: adminUser.id,
                action: 'SYSTEM_SEED_COMPLETED',
                entityType: 'System',
                details: { institution: 'RYMEC Ballari', seededStudents: createdStudents.length },
            },
        });
    }
    console.log('✅ RYMEC AttendX seed completed.');
}
if (require.main === module) {
    const prisma = new client_1.PrismaClient();
    runSeed(prisma)
        .catch((err) => {
        console.error('❌ Seed failed:', err);
        process.exit(1);
    })
        .finally(async () => {
        await prisma.$disconnect();
    });
}
