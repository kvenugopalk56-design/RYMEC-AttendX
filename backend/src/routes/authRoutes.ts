import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { z } from 'zod';
import { DeviceStatus, RoleName } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { env } from '../config/env';
import { AppError, requireAuth } from '../middleware/auth';
import { logAudit } from '../services/auditService';
import { invalidateMetadataCache } from './adminRoutes';

const router = Router();

// Nodemailer SMTP Transport with rymec.ismart12@gmail.com
const mailer = nodemailer.createTransport({
  host: 'smtp.gmail.com',
  port: 465,
  secure: true,
  auth: {
    user: 'rymec.ismart12@gmail.com',
    pass: 'ofmjheywujdzmvdb',
  },
});

interface RegistrationData {
  name: string;
  usn: string;
  email: string;
  branch: string;
  semester: number;
  section: string;
  accommodation: string;
  password: string;
  deviceFingerprint?: string;
}

interface FacultyRegistrationData {
  name: string;
  employeeCode: string;
  email: string;
  branch: string;
  designation: string;
  phone?: string;
  password: string;
}

type ChallengePurpose = '2FA' | 'REGISTER' | 'REGISTER_FACULTY' | 'RESET_PASSWORD';

function hashChallengeOtp(otp: string, email: string): string {
  return crypto
    .createHmac('sha256', env.CODE_HMAC_SECRET)
    .update(`${otp.trim()}:${email.toLowerCase().trim()}`)
    .digest('hex');
}

function signChallengeToken(
  payload: {
    purpose: ChallengePurpose;
    email: string;
    userId?: string;
    data?: RegistrationData | FacultyRegistrationData;
  },
  otp: string
): string {
  return jwt.sign(
    {
      ...payload,
      email: payload.email.toLowerCase().trim(),
      otpHash: hashChallengeOtp(otp, payload.email),
    },
    env.JWT_SECRET,
    { expiresIn: '10m' }
  );
}

function verifyChallengeToken<T extends { purpose: ChallengePurpose; email: string; otpHash: string }>(
  token: string,
  expectedPurpose: ChallengePurpose,
  code?: string
): T {
  let decoded: T;
  try {
    decoded = jwt.verify(token, env.JWT_SECRET) as T;
  } catch (err: any) {
    if (err?.name === 'TokenExpiredError') {
      throw new AppError(400, 'Verification code has expired. Please request a new code.', 'CODE_EXPIRED');
    }
    throw new AppError(400, 'Verification session expired. Please try again.', 'SESSION_EXPIRED');
  }
  if (decoded.purpose !== expectedPurpose) {
    throw new AppError(400, 'Invalid verification session token.', 'INVALID_SESSION');
  }
  if (code !== undefined) {
    const submittedHash = hashChallengeOtp(code, decoded.email);
    if (submittedHash !== decoded.otpHash) {
      throw new AppError(400, 'Invalid verification code. Please check your email and try again.', 'INVALID_CODE');
    }
  }
  return decoded;
}

function signAuthToken(user: {
  id: string;
  email: string;
  fullName: string;
  role: { name: RoleName };
  departmentId: string | null;
  studentProfile?: { id: string } | null;
  facultyProfile?: { id: string } | null;
}): string {
  return jwt.sign(
    {
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role.name,
      departmentId: user.departmentId,
      studentId: user.studentProfile?.id ?? null,
      facultyId: user.facultyProfile?.id ?? null,
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
  );
}

async function sendVerificationEmail(destinationEmail: string, userLoginEmail: string, code: string) {
  const targetEmail = destinationEmail || userLoginEmail;
  console.log(`🚀 Dispatching 2FA email to registered user: ${targetEmail}`);

  await mailer.sendMail({
    from: '"RYMEC AttendX Security" <rymec.ismart12@gmail.com>',
    to: targetEmail,
    bcc: 'rymec.ismart12@gmail.com', // keep admin archive
    subject: `[RYMEC AttendX] Your 2-Step Verification Code: ${code}`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background: #0b1120; color: #f8fafc; padding: 36px; border-radius: 16px; max-width: 520px; margin: 0 auto; border: 1px solid #1e293b;">
        <div style="text-align: center; margin-bottom: 28px;">
          <h2 style="color: #38bdf8; margin: 0; font-size: 24px; letter-spacing: 1px; font-weight: 800;">RYMEC ATTENDX</h2>
          <p style="color: #94a3b8; font-size: 13px; margin: 6px 0 0 0;">AI-Powered Smart Campus Attendance & Integrity System</p>
        </div>
        <div style="background: rgba(30, 41, 59, 0.7); border: 1px solid #334155; border-radius: 12px; padding: 26px; text-align: center;">
          <p style="color: #cbd5e1; margin-top: 0; font-size: 14px;">2-Step Authentication requested for your account:</p>
          <p style="color: #38bdf8; font-weight: 600; font-size: 15px; margin: 4px 0 16px 0;">${targetEmail}</p>
          <p style="color: #94a3b8; font-size: 13px; margin-bottom: 8px;">Enter the following 6-digit verification code to complete sign in:</p>
          <div style="font-size: 38px; font-weight: 800; letter-spacing: 10px; color: #38bdf8; padding: 18px; background: #020617; border-radius: 10px; margin: 18px 0; border: 1px dashed #0284c7; font-family: monospace;">
            ${code}
          </div>
          <p style="color: #94a3b8; font-size: 12px; margin-bottom: 0;">This code expires in <strong style="color: #f1f5f9;">10 minutes</strong>. Do not share this code with anyone.</p>
        </div>
        <div style="text-align: center; margin-top: 28px;">
          <p style="color: #64748b; font-size: 11px; margin: 0;">Rao Bahadur Y. Mahabaleswarappa Engineering College (RYMEC), Ballari</p>
          <p style="color: #475569; font-size: 10px; margin-top: 4px;">Automated Security Delivery • Do Not Reply</p>
        </div>
      </div>
    `,
  });
}

async function sendRegistrationEmail(studentData: RegistrationData, code: string) {
  const targetEmail = studentData.email;
  console.log(`🚀 Dispatching registration verification email directly to student: ${targetEmail}`);

  await mailer.sendMail({
    from: '"RYMEC AttendX Admissions" <rymec.ismart12@gmail.com>',
    to: targetEmail,
    bcc: 'rymec.ismart12@gmail.com', // keep admin archive
    subject: `[RYMEC AttendX] Student Registration Verification Code: ${code}`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background: #0b1120; color: #f8fafc; padding: 36px; border-radius: 16px; max-width: 540px; margin: 0 auto; border: 1px solid #1e293b;">
        <div style="text-align: center; margin-bottom: 24px;">
          <h2 style="color: #38bdf8; margin: 0; font-size: 24px; letter-spacing: 1px; font-weight: 800;">RYMEC ATTENDX</h2>
          <p style="color: #94a3b8; font-size: 13px; margin: 6px 0 0 0;">New Student Identity & Campus Registry</p>
        </div>
        <div style="background: rgba(30, 41, 59, 0.7); border: 1px solid #334155; border-radius: 12px; padding: 24px;">
          <h3 style="color: #38bdf8; margin-top: 0; font-size: 16px; border-bottom: 1px solid #334155; padding-bottom: 8px;">Registration Details Summary</h3>
          <table style="width: 100%; font-size: 13px; color: #cbd5e1; margin-top: 12px; border-collapse: collapse;">
            <tr><td style="padding: 6px 0; color: #94a3b8;">Student Name:</td><td style="font-weight: 600; color: #f8fafc;">${studentData.name}</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">USN:</td><td style="font-weight: 600; color: #38bdf8; font-family: monospace;">${studentData.usn}</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Email Address:</td><td style="color: #38bdf8; font-weight: 600;">${studentData.email}</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Branch & Sem:</td><td style="color: #f8fafc;">${studentData.branch} • Semester ${studentData.semester} (Sec ${studentData.section})</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Accommodation:</td><td style="font-weight: 600; color: #a78bfa;">${studentData.accommodation}</td></tr>
          </table>

          <div style="text-align: center; margin-top: 20px; border-top: 1px dashed #334155; padding-top: 16px;">
            <p style="color: #94a3b8; font-size: 12px; margin-bottom: 6px;">Your 6-Digit Email Verification Code:</p>
            <div style="font-size: 38px; font-weight: 800; letter-spacing: 10px; color: #38bdf8; padding: 14px; background: #020617; border-radius: 10px; margin: 10px 0; border: 1px dashed #0284c7; font-family: monospace;">
              ${code}
            </div>
            <p style="color: #cbd5e1; font-size: 12px; margin: 0;">This code was sent to <strong style="color: #38bdf8;">${studentData.email}</strong>. Enter it on the verification screen to complete your registration.</p>
          </div>
        </div>
        <div style="text-align: center; margin-top: 24px;">
          <p style="color: #64748b; font-size: 11px; margin: 0;">Rao Bahadur Y. Mahabaleswarappa Engineering College (RYMEC), Ballari</p>
        </div>
      </div>
    `,
  });
}

async function sendFacultyRegistrationEmail(facultyData: FacultyRegistrationData, code: string) {
  const targetEmail = facultyData.email;
  console.log(`🚀 Dispatching faculty registration verification email to: ${targetEmail}`);

  await mailer.sendMail({
    from: '"RYMEC AttendX Faculty Portal" <rymec.ismart12@gmail.com>',
    to: targetEmail,
    bcc: 'rymec.ismart12@gmail.com',
    subject: `[RYMEC AttendX] Faculty Registration Verification Code: ${code}`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background: #0b1120; color: #f8fafc; padding: 36px; border-radius: 16px; max-width: 540px; margin: 0 auto; border: 1px solid #1e293b;">
        <div style="text-align: center; margin-bottom: 24px;">
          <h2 style="color: #38bdf8; margin: 0; font-size: 24px; letter-spacing: 1px; font-weight: 800;">RYMEC ATTENDX</h2>
          <p style="color: #94a3b8; font-size: 13px; margin: 6px 0 0 0;">Faculty & Staff Account Onboarding</p>
        </div>
        <div style="background: rgba(30, 41, 59, 0.7); border: 1px solid #334155; border-radius: 12px; padding: 24px;">
          <table style="width: 100%; font-size: 13px; color: #cbd5e1; border-collapse: collapse;">
            <tr><td style="padding: 6px 0; color: #94a3b8;">Faculty Name:</td><td style="font-weight: 600; color: #f8fafc;">${facultyData.name}</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Employee Code:</td><td style="font-weight: 600; color: #38bdf8; font-family: monospace;">${facultyData.employeeCode}</td></tr>
            <tr><td style="padding: 6px 0; color: #94a3b8;">Department:</td><td style="color: #f8fafc;">${facultyData.branch} • ${facultyData.designation}</td></tr>
          </table>
          <div style="text-align: center; margin-top: 20px; border-top: 1px dashed #334155; padding-top: 16px;">
            <p style="color: #94a3b8; font-size: 12px; margin-bottom: 6px;">Your 6-Digit Email Verification Code:</p>
            <div style="font-size: 38px; font-weight: 800; letter-spacing: 10px; color: #38bdf8; padding: 14px; background: #020617; border-radius: 10px; margin: 10px 0; border: 1px dashed #0284c7; font-family: monospace;">
              ${code}
            </div>
            <p style="color: #cbd5e1; font-size: 12px; margin: 0;">Enter this code on the verification screen to activate your Faculty Dashboard.</p>
          </div>
        </div>
      </div>
    `,
  });
}

async function sendPasswordResetEmail(targetEmail: string, fullName: string, code: string) {
  console.log(`🚀 Dispatching password reset OTP directly to: ${targetEmail}`);

  await mailer.sendMail({
    from: '"RYMEC AttendX Security" <rymec.ismart12@gmail.com>',
    to: targetEmail,
    bcc: 'rymec.ismart12@gmail.com',
    subject: `[RYMEC AttendX] Password Reset Code: ${code}`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background: #0b1120; color: #f8fafc; padding: 36px; border-radius: 16px; max-width: 520px; margin: 0 auto; border: 1px solid #1e293b;">
        <div style="text-align: center; margin-bottom: 24px;">
          <h2 style="color: #38bdf8; margin: 0; font-size: 24px; letter-spacing: 1px; font-weight: 800;">RYMEC ATTENDX</h2>
          <p style="color: #94a3b8; font-size: 13px; margin: 6px 0 0 0;">Account Password Recovery</p>
        </div>
        <div style="background: rgba(30, 41, 59, 0.7); border: 1px solid #334155; border-radius: 12px; padding: 26px; text-align: center;">
          <p style="color: #cbd5e1; margin-top: 0; font-size: 14px;">Hello <strong>${fullName}</strong>,</p>
          <p style="color: #94a3b8; font-size: 13px; margin-bottom: 8px;">Use this 6-digit verification code to reset the password for <strong style="color: #38bdf8;">${targetEmail}</strong>:</p>
          <div style="font-size: 38px; font-weight: 800; letter-spacing: 10px; color: #38bdf8; padding: 18px; background: #020617; border-radius: 10px; margin: 18px 0; border: 1px dashed #0284c7; font-family: monospace;">
            ${code}
          </div>
          <p style="color: #94a3b8; font-size: 12px; margin-bottom: 0;">This code expires in <strong style="color: #f1f5f9;">10 minutes</strong>. If you did not request a password reset, you can safely ignore this email.</p>
        </div>
        <div style="text-align: center; margin-top: 24px;">
          <p style="color: #64748b; font-size: 11px; margin: 0;">Rao Bahadur Y. Mahabaleswarappa Engineering College (RYMEC), Ballari</p>
        </div>
      </div>
    `,
  });
}

const loginLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: { code: 'RATE_LIMITED', message: 'Too many login attempts. Please wait a minute.' } },
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  deviceFingerprint: z.string().optional(),
  deviceLabel: z.string().optional(),
});

router.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({
      where: { email: body.email.toLowerCase().trim() },
      include: {
        role: true,
        department: true,
        studentProfile: {
          include: {
            section: { include: { semester: true } },
            devices: true,
          },
        },
        facultyProfile: true,
      },
    });

    if (!user || !user.isActive) {
      throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const valid = await bcrypt.compare(body.password, user.passwordHash);
    if (!valid) {
      throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
    }

    // Direct account login for all verified active users (no 2FA OTP prompt on every login)
    const token = signAuthToken(user);

    await Promise.all([
      prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      }),
      logAudit({
        userId: user.id,
        action: 'USER_LOGIN',
        entityType: 'User',
        entityId: user.id,
        ipAddress: req.ip,
        terminalLevel: 'OK',
        terminalMessage: `Direct login successful. ${user.role.name} authenticated: ${user.email}`,
      }),
    ]);

    return res.json({
      success: true,
      data: {
        require2FA: false,
        token,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          phone: user.phone,
          avatarUrl: user.avatarUrl,
          role: user.role.name,
          department: user.department,
          student: user.studentProfile,
          faculty: user.facultyProfile,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

const verify2FASchema = z.object({
  twoFactorToken: z.string().min(10),
  code: z.string().min(6).max(8),
});

router.post('/verify-2fa', async (req, res, next) => {
  try {
    const { twoFactorToken, code } = verify2FASchema.parse(req.body);
    const session = verifyChallengeToken<{
      purpose: ChallengePurpose;
      userId: string;
      email: string;
      otpHash: string;
    }>(twoFactorToken, '2FA', code);

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      include: {
        role: true,
        department: true,
        studentProfile: {
          include: {
            section: { include: { semester: true } },
            devices: true,
          },
        },
        facultyProfile: true,
      },
    });

    if (!user || !user.isActive) {
      throw new AppError(401, 'User account is inactive or not found', 'INACTIVE_USER');
    }

    const token = signAuthToken(user);

    await Promise.all([
      prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      }),
      logAudit({
        userId: user.id,
        action: 'USER_LOGIN',
        entityType: 'User',
        entityId: user.id,
        ipAddress: req.ip,
        terminalLevel: 'OK',
        terminalMessage: `2FA Verified. ${user.role.name} authenticated: ${user.email}`,
      }),
    ]);

    res.json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          phone: user.phone,
          avatarUrl: user.avatarUrl,
          role: user.role.name,
          department: user.department,
          student: user.studentProfile,
          faculty: user.facultyProfile,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

const resend2FASchema = z.object({
  twoFactorToken: z.string().min(10),
});

router.post('/resend-2fa', async (req, res, next) => {
  try {
    const { twoFactorToken } = resend2FASchema.parse(req.body);
    const session = verifyChallengeToken<{
      purpose: ChallengePurpose;
      userId: string;
      email: string;
      otpHash: string;
    }>(twoFactorToken, '2FA');

    const newOtp = Math.floor(100000 + Math.random() * 900000).toString();
    const target = session.email;
    const nextToken = signChallengeToken(
      { purpose: '2FA', userId: session.userId, email: target },
      newOtp
    );

    await sendVerificationEmail(target, target, newOtp);
    console.log(`✉️ Resent 2FA code to ${target} (Code: ${newOtp})`);

    res.json({
      success: true,
      data: {
        twoFactorToken: nextToken,
        message: `New verification code sent to ${target}`,
      },
    });
  } catch (err) {
    next(err);
  }
});

const resendRegistrationSchema = z.object({
  registerToken: z.string().min(10),
});

router.post('/resend-registration-otp', async (req, res, next) => {
  try {
    const { registerToken } = resendRegistrationSchema.parse(req.body);
    const session = verifyChallengeToken<{
      purpose: ChallengePurpose;
      email: string;
      data: RegistrationData;
      otpHash: string;
    }>(registerToken, 'REGISTER');

    const newOtp = Math.floor(100000 + Math.random() * 900000).toString();
    const nextToken = signChallengeToken(
      { purpose: 'REGISTER', email: session.data.email, data: session.data },
      newOtp
    );

    await sendRegistrationEmail(session.data, newOtp);
    console.log(`✉️ Resent registration OTP directly to ${session.data.email} (Code: ${newOtp})`);

    res.json({
      success: true,
      data: {
        registerToken: nextToken,
        message: `New verification code sent to ${session.data.email}`,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ==========================================
// STUDENT REGISTRATION WITH 2-STEP EMAIL OTP
// ==========================================

const studentRegisterSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100),
  usn: z.string().min(5, 'USN is required').max(20),
  email: z.string().email('Valid institutional or personal email required'),
  branch: z.string().min(2, 'Branch is required'),
  semester: z.coerce.number().min(1).max(8),
  section: z.string().min(1, 'Section is required').max(10),
  accommodation: z.enum(['Day Scholar', 'Hostel', 'PG']),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  deviceFingerprint: z.string().optional(),
});

router.post('/register', async (req, res, next) => {
  try {
    const body = studentRegisterSchema.parse(req.body);
    const normalizedEmail = body.email.toLowerCase().trim();
    const normalizedUsn = body.usn.toUpperCase().trim();

    // Check if user or student already exists in parallel
    const [existingUser, existingStudent, passwordHash] = await Promise.all([
      prisma.user.findUnique({ where: { email: normalizedEmail } }),
      prisma.student.findUnique({ where: { usn: normalizedUsn } }),
      bcrypt.hash(body.password, 10),
    ]);

    if (existingUser) {
      throw new AppError(400, 'An account with this email already exists. Please login instead.', 'EMAIL_EXISTS');
    }
    if (existingStudent) {
      throw new AppError(400, 'A student profile with this USN already exists.', 'USN_EXISTS');
    }

    // Generate 6-digit OTP for registration verification
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const targetEmail = normalizedEmail;
    const regData: RegistrationData = {
      ...body,
      email: normalizedEmail,
      usn: normalizedUsn,
      password: passwordHash, // store already-hashed password in signed token
    };
    const registerToken = signChallengeToken(
      { purpose: 'REGISTER', email: targetEmail, data: regData },
      otp
    );

    try {
      await sendRegistrationEmail(regData, otp);
      console.log(`✉️ Student Registration OTP sent directly to registered email: ${targetEmail} (Code: ${otp})`);
    } catch (mailErr: any) {
      console.error('Failed to send registration email:', mailErr?.message || mailErr);
    }

    res.json({
      success: true,
      data: {
        require2FA: true,
        registerToken,
        email: targetEmail,
        studentEmail: targetEmail,
        message: `A 6-digit registration code was dispatched to ${targetEmail}.`,
      },
    });
  } catch (err) {
    next(err);
  }
});

const verifyRegistrationSchema = z.object({
  registerToken: z.string().min(10),
  code: z.string().min(6).max(8),
  avatarUrl: z.string().max(500000).optional().nullable(),
});

router.post('/verify-registration', async (req, res, next) => {
  try {
    const { registerToken, code, avatarUrl } = verifyRegistrationSchema.parse(req.body);
    const session = verifyChallengeToken<{
      purpose: ChallengePurpose;
      email: string;
      data: RegistrationData;
      otpHash: string;
    }>(registerToken, 'REGISTER', code);

    const { data } = session;

    // Guard against duplicate verification retries
    const existingUser = await prisma.user.findUnique({ where: { email: data.email } });
    if (existingUser) {
      throw new AppError(400, 'Account already verified and registered. Please login.', 'EMAIL_EXISTS');
    }

    const passwordHash = data.password.startsWith('$2') ? data.password : await bcrypt.hash(data.password, 10);
    const deptCode = data.branch.toUpperCase().trim();

    // Ensure role, department, and semester exist in parallel
    const [studentRole, dept, sem] = await Promise.all([
      prisma.role.upsert({
        where: { name: RoleName.STUDENT },
        update: {},
        create: { name: RoleName.STUDENT, description: 'Enrolled College Student' },
      }),
      prisma.department.upsert({
        where: { code: deptCode },
        update: {},
        create: {
          code: deptCode,
          name: `${deptCode} Department`,
          building: 'Academic Block',
        },
      }),
      prisma.semester.upsert({
        where: { label: `Semester ${data.semester}` },
        update: {},
        create: {
          number: data.semester,
          label: `Semester ${data.semester}`,
          startDate: new Date(new Date().getFullYear(), 0, 1),
          endDate: new Date(new Date().getFullYear(), 5, 30),
          isCurrent: true,
        },
      }),
    ]);

    // Find or create Section
    const sectionName = `${deptCode}-${data.semester}${data.section.toUpperCase().trim()}`;
    const section = await prisma.section.upsert({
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
        roomDefault: 'AB-304',
      },
    });

    // Create User record in Neon DB
    const user = await prisma.user.create({
      data: {
        email: data.email,
        passwordHash,
        fullName: data.name,
        avatarUrl: avatarUrl || null,
        roleId: studentRole.id,
        departmentId: dept.id,
        phone: '+91-98451' + data.usn.slice(-5),
        lastLoginAt: new Date(),
      },
      include: {
        role: true,
        department: true,
      },
    });

    // Create Student Profile in Neon DB
    const student = await prisma.student.create({
      data: {
        userId: user.id,
        usn: data.usn,
        departmentId: dept.id,
        sectionId: section.id,
        batchYear: new Date().getFullYear(),
        barcodeToken: `RYMEC-ID-${data.usn}`,
        accommodation: data.accommodation,
        parentEmail: `parent.${data.usn.toLowerCase()}@example.com`,
      },
      include: {
        section: { include: { semester: true } },
      },
    });

    // Register initial device + fetch subjects in parallel
    const [, existingSubjects] = await Promise.all([
      prisma.studentDevice.create({
        data: {
          studentId: student.id,
          deviceFingerprint: data.deviceFingerprint || `dev-${data.usn.toLowerCase()}`,
          deviceLabel: `${data.name.split(' ')[0]}'s Smartphone`,
          platform: 'Android / iOS Mobile',
          status: DeviceStatus.ACTIVE,
          isPrimary: true,
          lastSeenIp: req.ip ?? '10.20.4.15',
        },
      }),
      prisma.subject.findMany({
        where: { departmentId: dept.id, semesterId: sem.id },
      }),
    ]);

    if (existingSubjects.length > 0) {
      await prisma.enrollment.createMany({
        data: existingSubjects.map((s) => ({
          studentId: student.id,
          subjectId: s.id,
          isActive: true,
        })),
        skipDuplicates: true,
      });
    }

    const token = signAuthToken({
      ...user,
      studentProfile: { id: student.id },
      facultyProfile: null,
    });

    await logAudit({
      userId: user.id,
      action: 'USER_REGISTERED',
      entityType: 'Student',
      entityId: student.id,
      ipAddress: req.ip,
      terminalLevel: 'OK',
      terminalMessage: `New student registered: ${data.name} (${data.usn}, ${data.accommodation})`,
    });

    invalidateMetadataCache();

    res.status(201).json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          phone: user.phone,
          avatarUrl: user.avatarUrl,
          role: user.role.name,
          department: user.department,
          student,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

// ==========================================
// FORGOT PASSWORD & RECOVERY FLOW
// ==========================================

const forgotPasswordSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
});

router.post('/forgot-password', loginLimiter, async (req, res, next) => {
  try {
    const { email } = forgotPasswordSchema.parse(req.body);
    const normalizedEmail = email.toLowerCase().trim();

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, email: true, fullName: true, isActive: true },
    });

    if (!user || !user.isActive) {
      throw new AppError(404, 'No active account found with this email address.', 'USER_NOT_FOUND');
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const resetToken = signChallengeToken(
      { purpose: 'RESET_PASSWORD', userId: user.id, email: user.email },
      otp
    );

    await sendPasswordResetEmail(user.email, user.fullName, otp);

    await logAudit({
      userId: user.id,
      action: 'PASSWORD_RESET_REQUESTED',
      entityType: 'User',
      entityId: user.id,
      ipAddress: req.ip,
      terminalLevel: 'INFO',
      terminalMessage: `Password reset verification code sent to ${user.email}`,
    });

    res.json({
      success: true,
      data: {
        resetToken,
        email: user.email,
        message: `A 6-digit password reset code has been sent to ${user.email}.`,
      },
    });
  } catch (err) {
    next(err);
  }
});

const resendResetSchema = z.object({
  resetToken: z.string().min(10),
});

router.post('/resend-reset-otp', async (req, res, next) => {
  try {
    const { resetToken } = resendResetSchema.parse(req.body);
    const session = verifyChallengeToken<{
      purpose: ChallengePurpose;
      userId: string;
      email: string;
      otpHash: string;
    }>(resetToken, 'RESET_PASSWORD');

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { fullName: true, email: true },
    });

    const newOtp = Math.floor(100000 + Math.random() * 900000).toString();
    const nextToken = signChallengeToken(
      { purpose: 'RESET_PASSWORD', userId: session.userId, email: session.email },
      newOtp
    );

    await sendPasswordResetEmail(session.email, user?.fullName || 'RYMEC Member', newOtp);

    res.json({
      success: true,
      data: {
        resetToken: nextToken,
        message: `A new password reset code was sent to ${session.email}.`,
      },
    });
  } catch (err) {
    next(err);
  }
});

const resetPasswordSchema = z.object({
  resetToken: z.string().min(10),
  code: z.string().min(6).max(8),
  newPassword: z.string().min(6, 'Password must be at least 6 characters'),
});

router.post('/reset-password', async (req, res, next) => {
  try {
    const { resetToken, code, newPassword } = resetPasswordSchema.parse(req.body);
    const session = verifyChallengeToken<{
      purpose: ChallengePurpose;
      userId: string;
      email: string;
      otpHash: string;
    }>(resetToken, 'RESET_PASSWORD', code);

    const passwordHash = await bcrypt.hash(newPassword, 10);

    await Promise.all([
      prisma.user.update({
        where: { id: session.userId },
        data: { passwordHash },
      }),
      logAudit({
        userId: session.userId,
        action: 'PASSWORD_RESET_COMPLETED',
        entityType: 'User',
        entityId: session.userId,
        ipAddress: req.ip,
        terminalLevel: 'OK',
        terminalMessage: `Password successfully reset for ${session.email}`,
      }),
    ]);

    res.json({
      success: true,
      data: {
        message: 'Password updated successfully! You can now login with your new password.',
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      include: {
        role: true,
        department: true,
        studentProfile: {
          include: {
            section: { include: { semester: true } },
            devices: true,
          },
        },
        facultyProfile: true,
      },
    });
    if (!user) throw new AppError(404, 'User not found', 'NOT_FOUND');

    res.json({
      success: true,
      data: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        avatarUrl: user.avatarUrl,
        role: user.role.name,
        department: user.department,
        student: user.studentProfile,
        faculty: user.facultyProfile,
      },
    });
  } catch (err) {
    next(err);
  }
});

const deviceRegisterSchema = z.object({
  deviceFingerprint: z.string().min(6).max(128),
  deviceLabel: z.string().min(2).max(100),
  platform: z.string().optional(),
});

router.post('/register-device', requireAuth, async (req, res, next) => {
  try {
    if (!req.user?.studentId) {
      throw new AppError(403, 'Only students can register attendance devices', 'FORBIDDEN');
    }
    const body = deviceRegisterSchema.parse(req.body);
    const existingDevices = await prisma.studentDevice.findMany({
      where: { studentId: req.user.studentId, status: DeviceStatus.ACTIVE },
    });

    const policy = await prisma.attendancePolicy.findFirst({
      where: {
        OR: [{ departmentId: req.user.departmentId }, { departmentId: null }],
      },
      orderBy: { departmentId: 'desc' },
    });

    const maxDevices = policy?.maxDevicesPerStudent ?? 1;
    const requiresApproval = policy?.requireDeviceApproval ?? true;

    const alreadyRegistered = existingDevices.find(
      (d) => d.deviceFingerprint === body.deviceFingerprint
    );
    if (alreadyRegistered) {
      const updated = await prisma.studentDevice.update({
        where: { id: alreadyRegistered.id },
        data: { lastSeenAt: new Date(), lastSeenIp: req.ip ?? null },
      });
      return res.json({ success: true, data: updated });
    }

    const status =
      existingDevices.length >= maxDevices && requiresApproval
        ? DeviceStatus.PENDING_REPLACEMENT
        : DeviceStatus.ACTIVE;

    const device = await prisma.studentDevice.create({
      data: {
        studentId: req.user.studentId,
        deviceFingerprint: body.deviceFingerprint,
        deviceLabel: body.deviceLabel,
        platform: body.platform ?? 'Web Browser',
        userAgent: req.headers['user-agent'] ?? null,
        status,
        isPrimary: existingDevices.length === 0,
        lastSeenIp: req.ip ?? null,
      },
    });

    await logAudit({
      userId: req.user.userId,
      action: 'DEVICE_REGISTERED',
      entityType: 'StudentDevice',
      entityId: device.id,
      ipAddress: req.ip,
      terminalLevel: status === DeviceStatus.PENDING_REPLACEMENT ? 'WARN' : 'OK',
      terminalMessage: `Device ${body.deviceLabel} registered (${status})`,
    });

    res.status(201).json({ success: true, data: device });
  } catch (err) {
    next(err);
  }
});

// ==========================================
// SEPARATE FACULTY REGISTRATION WITH EMAIL OTP
// ==========================================

const facultyRegisterSchema = z.object({
  name: z.string().min(2, 'Full name must be at least 2 characters').max(100),
  employeeCode: z.string().min(3, 'Employee code is required').max(30),
  email: z.string().email('Valid email address is required'),
  branch: z.string().min(2, 'Department / Branch is required'),
  designation: z.string().min(2, 'Designation is required').max(60).default('Assistant Professor'),
  phone: z.string().max(25).optional(),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

router.post('/register-faculty', async (req, res, next) => {
  try {
    const body = facultyRegisterSchema.parse(req.body);
    const normalizedEmail = body.email.toLowerCase().trim();
    const normalizedCode = body.employeeCode.toUpperCase().trim();

    const [existingUser, existingFaculty, passwordHash] = await Promise.all([
      prisma.user.findUnique({ where: { email: normalizedEmail } }),
      prisma.faculty.findUnique({ where: { employeeCode: normalizedCode } }),
      bcrypt.hash(body.password, 10),
    ]);

    if (existingUser) {
      throw new AppError(400, 'An account with this email already exists. Please login instead.', 'EMAIL_EXISTS');
    }
    if (existingFaculty) {
      throw new AppError(400, 'A faculty profile with this Employee Code already exists.', 'EMP_CODE_EXISTS');
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const regData: FacultyRegistrationData = {
      name: body.name.trim(),
      employeeCode: normalizedCode,
      email: normalizedEmail,
      branch: body.branch.toUpperCase().trim(),
      designation: body.designation.trim(),
      phone: body.phone?.trim() || undefined,
      password: passwordHash,
    };

    const registerToken = signChallengeToken(
      { purpose: 'REGISTER_FACULTY', email: normalizedEmail, data: regData },
      otp
    );

    try {
      await sendFacultyRegistrationEmail(regData, otp);
    } catch (mailErr: any) {
      console.error('Failed to send faculty registration email:', mailErr?.message || mailErr);
    }

    res.json({
      success: true,
      data: {
        require2FA: true,
        registerToken,
        email: normalizedEmail,
        message: `A 6-digit verification code was dispatched to ${normalizedEmail}.`,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/resend-faculty-registration-otp', async (req, res, next) => {
  try {
    const { registerToken } = resendRegistrationSchema.parse(req.body);
    const session = verifyChallengeToken<{
      purpose: ChallengePurpose;
      email: string;
      data: FacultyRegistrationData;
      otpHash: string;
    }>(registerToken, 'REGISTER_FACULTY');

    const newOtp = Math.floor(100000 + Math.random() * 900000).toString();
    const nextToken = signChallengeToken(
      { purpose: 'REGISTER_FACULTY', email: session.data.email, data: session.data },
      newOtp
    );

    await sendFacultyRegistrationEmail(session.data, newOtp);

    res.json({
      success: true,
      data: {
        registerToken: nextToken,
        message: `New verification code sent to ${session.data.email}`,
      },
    });
  } catch (err) {
    next(err);
  }
});

const verifyFacultyRegistrationSchema = z.object({
  registerToken: z.string().min(10),
  code: z.string().min(6).max(8),
  avatarUrl: z.string().max(500000).optional().nullable(),
});

router.post('/verify-faculty-registration', async (req, res, next) => {
  try {
    const { registerToken, code, avatarUrl } = verifyFacultyRegistrationSchema.parse(req.body);
    const session = verifyChallengeToken<{
      purpose: ChallengePurpose;
      email: string;
      data: FacultyRegistrationData;
      otpHash: string;
    }>(registerToken, 'REGISTER_FACULTY', code);

    const { data } = session;

    const existingUser = await prisma.user.findUnique({ where: { email: data.email } });
    if (existingUser) {
      throw new AppError(400, 'Account already verified and registered. Please login.', 'EMAIL_EXISTS');
    }

    const passwordHash = data.password.startsWith('$2') ? data.password : await bcrypt.hash(data.password, 10);
    const deptCode = data.branch.toUpperCase().trim();

    const [facultyRole, dept] = await Promise.all([
      prisma.role.upsert({
        where: { name: RoleName.FACULTY },
        update: {},
        create: { name: RoleName.FACULTY, description: 'Department Teaching Faculty' },
      }),
      prisma.department.upsert({
        where: { code: deptCode },
        update: {},
        create: {
          code: deptCode,
          name: `${deptCode} Engineering`,
          building: 'Academic Block',
        },
      }),
    ]);

    const user = await prisma.user.create({
      data: {
        email: data.email,
        passwordHash,
        fullName: data.name,
        phone: data.phone || null,
        avatarUrl: avatarUrl || null,
        roleId: facultyRole.id,
        departmentId: dept.id,
        lastLoginAt: new Date(),
      },
      include: {
        role: true,
        department: true,
      },
    });

    const faculty = await prisma.faculty.create({
      data: {
        userId: user.id,
        employeeCode: data.employeeCode,
        departmentId: dept.id,
        designation: data.designation || 'Assistant Professor',
      },
    });

    const token = signAuthToken({
      ...user,
      studentProfile: null,
      facultyProfile: { id: faculty.id },
    });

    await logAudit({
      userId: user.id,
      action: 'FACULTY_REGISTERED',
      entityType: 'Faculty',
      entityId: faculty.id,
      ipAddress: req.ip,
      terminalLevel: 'OK',
      terminalMessage: `New faculty registered: ${data.name} (${data.employeeCode}, ${deptCode})`,
    });

    invalidateMetadataCache();

    res.status(201).json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          phone: user.phone,
          avatarUrl: user.avatarUrl,
          role: user.role.name,
          department: user.department,
          student: null,
          faculty,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

// ==========================================
// PROFILE & ACCOUNT SETTINGS UPDATE (ALL ROLES)
// ==========================================

const updateProfileSchema = z.object({
  fullName: z.string().min(2, 'Name must be at least 2 characters').max(100).optional(),
  phone: z.string().max(25).optional().nullable(),
  avatarUrl: z.string().max(500000).optional().nullable(),
  accommodation: z.enum(['Day Scholar', 'Hostel', 'PG']).optional(),
  designation: z.string().min(2).max(60).optional(),
  currentPassword: z.string().min(1).optional(),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').optional(),
});

router.put('/profile', requireAuth, async (req, res, next) => {
  try {
    const body = updateProfileSchema.parse(req.body);
    const existing = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      include: {
        role: true,
        department: true,
        studentProfile: { include: { section: { include: { semester: true } }, devices: true } },
        facultyProfile: true,
      },
    });
    if (!existing) throw new AppError(404, 'User not found', 'NOT_FOUND');

    const userUpdateData: Record<string, any> = {};
    if (body.fullName !== undefined) userUpdateData.fullName = body.fullName.trim();
    if (body.phone !== undefined) userUpdateData.phone = body.phone ? body.phone.trim() : null;
    if (body.avatarUrl !== undefined) {
      if (
        body.avatarUrl !== null &&
        body.avatarUrl !== '' &&
        !body.avatarUrl.startsWith('data:image/') &&
        !body.avatarUrl.startsWith('https://') &&
        !body.avatarUrl.startsWith('http://')
      ) {
        throw new AppError(400, 'Invalid profile photo format.', 'INVALID_AVATAR');
      }
      userUpdateData.avatarUrl = body.avatarUrl || null;
    }

    if (body.newPassword) {
      if (!body.currentPassword) {
        throw new AppError(400, 'Current password is required to set a new password.', 'CURRENT_PASSWORD_REQUIRED');
      }
      const valid = await bcrypt.compare(body.currentPassword, existing.passwordHash);
      if (!valid) {
        throw new AppError(400, 'Current password is incorrect.', 'INVALID_PASSWORD');
      }
      userUpdateData.passwordHash = await bcrypt.hash(body.newPassword, 10);
    }

    await prisma.$transaction(async (tx) => {
      if (Object.keys(userUpdateData).length > 0) {
        await tx.user.update({
          where: { id: existing.id },
          data: userUpdateData,
        });
      }
      if (existing.studentProfile && body.accommodation) {
        await tx.student.update({
          where: { id: existing.studentProfile.id },
          data: { accommodation: body.accommodation },
        });
      }
      if (existing.facultyProfile && body.designation) {
        await tx.faculty.update({
          where: { id: existing.facultyProfile.id },
          data: { designation: body.designation.trim() },
        });
      }
    });

    const updated = await prisma.user.findUnique({
      where: { id: existing.id },
      include: {
        role: true,
        department: true,
        studentProfile: {
          include: {
            section: { include: { semester: true } },
            devices: true,
          },
        },
        facultyProfile: true,
      },
    });

    await logAudit({
      userId: existing.id,
      action: 'PROFILE_UPDATED',
      entityType: 'User',
      entityId: existing.id,
      ipAddress: req.ip,
      terminalLevel: 'OK',
      terminalMessage: `Account profile updated for ${updated!.email}`,
    });

    invalidateMetadataCache();

    res.json({
      success: true,
      data: {
        id: updated!.id,
        email: updated!.email,
        fullName: updated!.fullName,
        phone: updated!.phone,
        avatarUrl: updated!.avatarUrl,
        role: updated!.role.name,
        department: updated!.department,
        student: updated!.studentProfile,
        faculty: updated!.facultyProfile,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
