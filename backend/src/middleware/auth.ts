import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { RoleName } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../lib/prisma';

export interface AuthUser {
  userId: string;
  email: string;
  fullName: string;
  role: RoleName;
  departmentId: string | null;
  studentId: string | null;
  facultyId: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export class AppError extends Error {
  statusCode: number;
  code: string;
  details?: unknown;

  constructor(statusCode: number, message: string, code = 'APP_ERROR', details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }

    const decoded = jwt.verify(token, env.JWT_SECRET) as {
      userId: string;
      email?: string;
      fullName?: string;
      role?: RoleName;
      departmentId?: string | null;
      studentId?: string | null;
      facultyId?: string | null;
    };

    // Fast path: hydrate req.user directly from signed JWT claims (avoids slow remote DB query on every API call)
    if (decoded.email && decoded.role) {
      req.user = {
        userId: decoded.userId,
        email: decoded.email,
        fullName: decoded.fullName || decoded.email,
        role: decoded.role,
        departmentId: decoded.departmentId ?? null,
        studentId: decoded.studentId ?? null,
        facultyId: decoded.facultyId ?? null,
      };
      return next();
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      include: {
        role: true,
        studentProfile: { select: { id: true } },
        facultyProfile: { select: { id: true } },
      },
    });

    if (!user || !user.isActive) {
      throw new AppError(401, 'Account inactive or not found', 'UNAUTHORIZED');
    }

    req.user = {
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role.name,
      departmentId: user.departmentId,
      studentId: user.studentProfile?.id ?? null,
      facultyId: user.facultyProfile?.id ?? null,
    };

    next();
  } catch (err) {
    if (err instanceof AppError) return next(err);
    return next(new AppError(401, 'Invalid or expired authentication token', 'INVALID_TOKEN'));
  }
}

export function requireRole(...allowedRoles: RoleName[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(403, `Access denied for role ${req.user.role}`, 'FORBIDDEN')
      );
    }
    return next();
  };
}
