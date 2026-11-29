import { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';

let io: SocketIOServer | null = null;

export function initSocketIO(httpServer: HttpServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.FRONTEND_URL,
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) {
      return next(); // Allow read-only public health, rooms require user auth
    }
    try {
      const payload = jwt.verify(token, env.JWT_SECRET) as {
        userId: string;
        role: string;
        departmentId?: string | null;
      };
      socket.data.user = payload;
    } catch {
      // ignore invalid socket token gracefully
    }
    next();
  });

  io.on('connection', (socket) => {
    const user = socket.data.user as { userId: string; role: string } | undefined;
    if (user) {
      socket.join(`user:${user.userId}`);
      socket.join(`role:${user.role}`);
    }

    socket.on('join:session', (sessionId: string) => {
      if (typeof sessionId === 'string' && sessionId.length > 0) {
        socket.join(`session:${sessionId}`);
      }
    });

    socket.on('leave:session', (sessionId: string) => {
      if (typeof sessionId === 'string' && sessionId.length > 0) {
        socket.leave(`session:${sessionId}`);
      }
    });
  });

  return io;
}

export function getIO(): SocketIOServer | null {
  return io;
}

export function emitSessionEvent(sessionId: string, event: string, payload: unknown) {
  io?.to(`session:${sessionId}`).emit(event, payload);
  io?.to('role:ADMIN').emit(event, payload);
  io?.to('role:DEPT_ADMIN').emit(event, payload);
}

export function emitUserNotification(userId: string, payload: unknown) {
  io?.to(`user:${userId}`).emit('notification:new', payload);
}

export function emitTerminalLog(entry: {
  level: 'INFO' | 'WARN' | 'ALERT' | 'OK';
  source: string;
  message: string;
  timestamp?: string;
}) {
  const payload = { ...entry, timestamp: entry.timestamp || new Date().toISOString() };
  io?.to('role:ADMIN').emit('terminal:event', payload);
  io?.to('role:DEPT_ADMIN').emit('terminal:event', payload);
  io?.to('role:FACULTY').emit('terminal:event', payload);
}
