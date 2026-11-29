import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { DeviceStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { env } from '../config/env';
import { AppError, requireAuth } from '../middleware/auth';
import { logAudit } from '../services/auditService';

const router = Router();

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
      terminalMessage: `${user.role.name} authenticated: ${user.email}`,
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
