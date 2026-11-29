import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { z } from 'zod';
import { DeviceStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { env } from '../config/env';
import { AppError, requireAuth } from '../middleware/auth';
import { logAudit } from '../services/auditService';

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

interface TwoFactorSession {
  userId: string;
  code: string;
  expiresAt: number;
  email: string;
  userEmail: string;
}

const twoFactorStore = new Map<string, TwoFactorSession>();

async function sendVerificationEmail(destinationEmail: string, userLoginEmail: string, code: string) {
  const recipients = Array.from(new Set(['rymec.ismart12@gmail.com', destinationEmail, userLoginEmail].filter(Boolean)));
  
  await mailer.sendMail({
    from: '"RYMEC AttendX Security" <rymec.ismart12@gmail.com>',
    to: recipients.join(', '),
    subject: `[RYMEC AttendX] 2-Step Verification Code: ${code}`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background: #0b1120; color: #f8fafc; padding: 36px; border-radius: 16px; max-width: 520px; margin: 0 auto; border: 1px solid #1e293b;">
        <div style="text-align: center; margin-bottom: 28px;">
          <h2 style="color: #38bdf8; margin: 0; font-size: 24px; letter-spacing: 1px; font-weight: 800;">RYMEC ATTENDX</h2>
          <p style="color: #94a3b8; font-size: 13px; margin: 6px 0 0 0;">AI-Powered Smart Campus Attendance & Integrity System</p>
        </div>
        <div style="background: rgba(30, 41, 59, 0.7); border: 1px solid #334155; border-radius: 12px; padding: 26px; text-align: center;">
          <p style="color: #cbd5e1; margin-top: 0; font-size: 14px;">2-Step Authentication requested for account:</p>
          <p style="color: #38bdf8; font-weight: 600; font-size: 15px; margin: 4px 0 16px 0;">${userLoginEmail}</p>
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

    // Generate 6-digit OTP for 2-Step Authentication
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const twoFactorToken = crypto.randomUUID();
    const targetEmail = 'rymec.ismart12@gmail.com';

    twoFactorStore.set(twoFactorToken, {
      userId: user.id,
      code: otp,
      expiresAt: Date.now() + 10 * 60 * 1000, // 10 minutes
      email: targetEmail,
      userEmail: user.email,
    });

    // Send real email via Gmail SMTP
    try {
      await sendVerificationEmail(targetEmail, user.email, otp);
      console.log(`✉️ 2FA Verification code sent to ${targetEmail} and ${user.email} (Code: ${otp})`);
    } catch (mailErr: any) {
      console.error('Failed to send 2FA email:', mailErr?.message || mailErr);
      // We still allow the session to proceed; code is logged to server console
    }

    await logAudit({
      userId: user.id,
      action: '2FA_CHALLENGE_ISSUED',
      entityType: 'User',
      entityId: user.id,
      ipAddress: req.ip,
      terminalLevel: 'INFO',
      terminalMessage: `2-Step verification code dispatched to ${targetEmail} for ${user.email}`,
    });

    res.json({
      success: true,
      data: {
        require2FA: true,
        twoFactorToken,
        email: targetEmail,
        userEmail: user.email,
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
    const session = twoFactorStore.get(twoFactorToken);

    if (!session) {
      throw new AppError(400, 'Verification session expired. Please sign in again.', 'SESSION_EXPIRED');
    }

    if (Date.now() > session.expiresAt) {
      twoFactorStore.delete(twoFactorToken);
      throw new AppError(400, 'Verification code has expired. Please request a new code.', 'CODE_EXPIRED');
    }

    if (session.code.trim() !== code.trim()) {
      throw new AppError(400, 'Invalid verification code. Please check your email and try again.', 'INVALID_CODE');
    }

    // Code matches! Clear the OTP session
    twoFactorStore.delete(twoFactorToken);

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

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const token = jwt.sign(
      {
        userId: user.id,
        role: user.role.name,
        departmentId: user.departmentId,
      },
      env.JWT_SECRET,
      { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
    );

    await logAudit({
      userId: user.id,
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: user.id,
      ipAddress: req.ip,
      terminalLevel: 'OK',
      terminalMessage: `2FA Verified. ${user.role.name} authenticated: ${user.email}`,
    });

    res.json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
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
    const session = twoFactorStore.get(twoFactorToken);

    if (!session) {
      throw new AppError(400, 'Verification session expired. Please sign in again.', 'SESSION_EXPIRED');
    }

    const newOtp = Math.floor(100000 + Math.random() * 900000).toString();
    session.code = newOtp;
    session.expiresAt = Date.now() + 10 * 60 * 1000;

    await sendVerificationEmail(session.email, session.userEmail, newOtp);
    console.log(`✉️ Resent 2FA code to ${session.email} (Code: ${newOtp})`);

    res.json({
      success: true,
      data: { message: `New verification code sent to ${session.email}` },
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

export default router;
