import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { apiRequest, getAuthToken, setAuthToken } from '../lib/api';
import { AuthUser, NotificationItem, TerminalEntry } from '../types';

interface ToastItem {
  id: string;
  title: string;
  message: string;
  variant: 'info' | 'success' | 'warning' | 'error';
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  socketConnected: boolean;
  socket: Socket | null;
  notifications: NotificationItem[];
  unreadCount: number;
  terminalLogs: TerminalEntry[];
  toasts: ToastItem[];
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => void;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [socketConnected, setSocketConnected] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [terminalLogs, setTerminalLogs] = useState<TerminalEntry[]>([
    {
      id: 'boot-1',
      level: 'OK',
      source: 'ATTENDX_CORE',
      message: 'RYMEC AttendX telemetry stream initialized.',
      timestamp: new Date().toISOString(),
    },
  ]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const socketRef = useRef<Socket | null>(null);

  const pushToast = (toast: Omit<ToastItem, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [{ ...toast, id }, ...prev].slice(0, 4));
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  };

  const dismissToast = (id: string) => setToasts((prev) => prev.filter((t) => t.id !== id));

  const refreshNotifications = async () => {
    if (!getAuthToken()) return;
    try {
      const data = await apiRequest<{ notifications: NotificationItem[]; unreadCount: number }>(
        '/api/notifications'
      );
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch {
      // silent
    }
  };

  const connectSocket = (token: string) => {
    if (socketRef.current) {
      socketRef.current.disconnect();
    }
    const socket = io('/', {
      auth: { token },
      transports: ['websocket', 'polling'],
    });
    socket.on('connect', () => setSocketConnected(true));
    socket.on('disconnect', () => setSocketConnected(false));
    socket.on('notification:new', (notif: NotificationItem) => {
      setNotifications((prev) => [notif, ...prev]);
      setUnreadCount((c) => c + 1);
      pushToast({ title: notif.title, message: notif.message, variant: 'info' });
    });
    socket.on('terminal:event', (entry: Omit<TerminalEntry, 'id'>) => {
      setTerminalLogs((prev) =>
        [{ ...entry, id: `${Date.now()}-${Math.random().toString(36).slice(2, 5)}` }, ...prev].slice(0, 60)
      );
    });
    socketRef.current = socket;
  };

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setLoading(false);
      return;
    }
    apiRequest<AuthUser>('/api/auth/me')
      .then((u) => {
        setUser(u);
        connectSocket(token);
        refreshNotifications();
      })
      .catch(() => {
        setAuthToken(null);
      })
      .finally(() => setLoading(false));

    return () => {
      socketRef.current?.disconnect();
    };
  }, []);

  const login = async (email: string, password: string) => {
    const data = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(data.token);
    setUser(data.user);
    connectSocket(data.token);
    await refreshNotifications();
    pushToast({
      title: `Welcome, ${data.user.fullName}`,
      message: `Signed in as ${data.user.role}`,
      variant: 'success',
    });
    return data.user;
  };

  const logout = () => {
    setAuthToken(null);
    setUser(null);
    setNotifications([]);
    setUnreadCount(0);
    socketRef.current?.disconnect();
    socketRef.current = null;
  };

  const markNotificationRead = async (id: string) => {
    await apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
  };

  const markAllNotificationsRead = async () => {
    await apiRequest('/api/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        socketConnected,
        socket: socketRef.current,
        notifications,
        unreadCount,
        terminalLogs,
        toasts,
        login,
        logout,
        refreshNotifications,
        markNotificationRead,
        markAllNotificationsRead,
        pushToast,
        dismissToast,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
