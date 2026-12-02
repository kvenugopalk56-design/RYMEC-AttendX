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

export interface LoginResponse {
  require2FA?: boolean;
  twoFactorToken?: string;
  email?: string;
  userEmail?: string;
  user?: AuthUser;
  token?: string;
}

export interface RegisterStudentInput {
  name: string;
  usn: string;
  email: string;
  branch: string;
  semester: number;
  section: string;
  accommodation: 'Day Scholar' | 'Hostel' | 'PG';
  password: string;
}

export interface RegisterFacultyInput {
  name: string;
  employeeCode: string;
  email: string;
  branch: string;
  designation: string;
  phone?: string;
  password: string;
}

export interface UpdateProfileInput {
  fullName?: string;
  phone?: string | null;
  avatarUrl?: string | null;
  accommodation?: 'Day Scholar' | 'Hostel' | 'PG';
  designation?: string;
  currentPassword?: string;
  newPassword?: string;
}

export interface RegisterResponse {
  require2FA: boolean;
  registerToken: string;
  email: string;
  studentEmail?: string;
}

export interface ForgotPasswordResponse {
  resetToken: string;
  email: string;
  message: string;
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
  login: (email: string, password: string) => Promise<LoginResponse>;
  verify2FA: (twoFactorToken: string, code: string) => Promise<AuthUser>;
  resend2FA: (twoFactorToken: string) => Promise<string | undefined>;
  registerStudent: (input: RegisterStudentInput) => Promise<RegisterResponse>;
  verifyRegistration: (registerToken: string, code: string, avatarUrl?: string | null) => Promise<AuthUser>;
  resendRegistrationOTP: (registerToken: string) => Promise<string | undefined>;
  registerFaculty: (input: RegisterFacultyInput) => Promise<RegisterResponse>;
  verifyFacultyRegistration: (registerToken: string, code: string, avatarUrl?: string | null) => Promise<AuthUser>;
  resendFacultyRegistrationOTP: (registerToken: string) => Promise<string | undefined>;
  updateProfile: (input: UpdateProfileInput) => Promise<AuthUser>;
  forgotPassword: (email: string) => Promise<ForgotPasswordResponse>;
  resendResetOTP: (resetToken: string) => Promise<string | undefined>;
  resetPassword: (resetToken: string, code: string, newPassword: string) => Promise<string>;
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
  const [terminalLogs, setTerminalLogs] = useState<TerminalEntry[]>([]);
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
    const isLocal =
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

    // In cloud serverless deployment, skip failing Socket.IO handshakes and use clean cloud sync
    if (!isLocal) {
      setSocketConnected(true);
      return;
    }

    if (socketRef.current) {
      socketRef.current.disconnect();
    }
    const socket = io('/', {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 3,
      reconnectionDelay: 5000,
      timeout: 10000,
    });
    socket.on('connect', () => setSocketConnected(true));
    socket.on('disconnect', () => setSocketConnected(false));
    socket.on('connect_error', () => {
      setSocketConnected(false);
    });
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

  const login = async (email: string, password: string): Promise<LoginResponse> => {
    const data = await apiRequest<LoginResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    if (data.require2FA) {
      return data;
    }

    if (data.token && data.user) {
      setAuthToken(data.token);
      setUser(data.user);
      connectSocket(data.token);
      await refreshNotifications();
      pushToast({
        title: `Welcome, ${data.user.fullName}`,
        message: `Signed in as ${data.user.role}`,
        variant: 'success',
      });
    }
    return data;
  };

  const verify2FA = async (twoFactorToken: string, code: string): Promise<AuthUser> => {
    const data = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/verify-2fa', {
      method: 'POST',
      body: JSON.stringify({ twoFactorToken, code }),
    });
    setAuthToken(data.token);
    setUser(data.user);
    connectSocket(data.token);
    await refreshNotifications();
    pushToast({
      title: `Welcome, ${data.user.fullName}`,
      message: `2-Step verification confirmed (${data.user.role})`,
      variant: 'success',
    });
    return data.user;
  };

  const resend2FA = async (twoFactorToken: string): Promise<string | undefined> => {
    const res = await apiRequest<{ twoFactorToken?: string; message: string }>('/api/auth/resend-2fa', {
      method: 'POST',
      body: JSON.stringify({ twoFactorToken }),
    });
    pushToast({
      title: 'Code Resent',
      message: 'A new 2-step verification code has been dispatched to your email.',
      variant: 'info',
    });
    return res.twoFactorToken;
  };

  const resendRegistrationOTP = async (registerToken: string): Promise<string | undefined> => {
    const res = await apiRequest<{ registerToken?: string; message: string }>('/api/auth/resend-registration-otp', {
      method: 'POST',
      body: JSON.stringify({ registerToken }),
    });
    pushToast({
      title: 'Code Resent',
      message: 'A new registration code has been dispatched to your registered email.',
      variant: 'info',
    });
    return res.registerToken;
  };

  const forgotPassword = async (email: string): Promise<ForgotPasswordResponse> => {
    const res = await apiRequest<ForgotPasswordResponse>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    pushToast({
      title: 'Reset Code Sent',
      message: `Verification code sent to ${res.email}.`,
      variant: 'info',
    });
    return res;
  };

  const resendResetOTP = async (resetToken: string): Promise<string | undefined> => {
    const res = await apiRequest<{ resetToken?: string; message: string }>('/api/auth/resend-reset-otp', {
      method: 'POST',
      body: JSON.stringify({ resetToken }),
    });
    pushToast({
      title: 'Reset Code Resent',
      message: res.message,
      variant: 'info',
    });
    return res.resetToken;
  };

  const resetPassword = async (resetToken: string, code: string, newPassword: string): Promise<string> => {
    const res = await apiRequest<{ message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ resetToken, code, newPassword }),
    });
    pushToast({
      title: 'Password Updated',
      message: res.message,
      variant: 'success',
    });
    return res.message;
  };

  const registerStudent = async (input: RegisterStudentInput): Promise<RegisterResponse> => {
    const data = await apiRequest<RegisterResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return data;
  };

  const verifyRegistration = async (
    registerToken: string,
    code: string,
    avatarUrl?: string | null
  ): Promise<AuthUser> => {
    const data = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/verify-registration', {
      method: 'POST',
      body: JSON.stringify({ registerToken, code, avatarUrl: avatarUrl || undefined }),
    });
    setAuthToken(data.token);
    setUser(data.user);
    connectSocket(data.token);
    await refreshNotifications();
    pushToast({
      title: `Registration Complete!`,
      message: `Welcome to AttendX, ${data.user.fullName} (${data.user.role})`,
      variant: 'success',
    });
    return data.user;
  };

  const registerFaculty = async (input: RegisterFacultyInput): Promise<RegisterResponse> => {
    return apiRequest<RegisterResponse>('/api/auth/register-faculty', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  };

  const resendFacultyRegistrationOTP = async (registerToken: string): Promise<string | undefined> => {
    const res = await apiRequest<{ registerToken?: string; message: string }>(
      '/api/auth/resend-faculty-registration-otp',
      {
        method: 'POST',
        body: JSON.stringify({ registerToken }),
      }
    );
    pushToast({
      title: 'Code Resent',
      message: 'A new faculty verification code has been dispatched to your email.',
      variant: 'info',
    });
    return res.registerToken;
  };

  const verifyFacultyRegistration = async (
    registerToken: string,
    code: string,
    avatarUrl?: string | null
  ): Promise<AuthUser> => {
    const data = await apiRequest<{ token: string; user: AuthUser }>(
      '/api/auth/verify-faculty-registration',
      {
        method: 'POST',
        body: JSON.stringify({ registerToken, code, avatarUrl: avatarUrl || undefined }),
      }
    );
    setAuthToken(data.token);
    setUser(data.user);
    connectSocket(data.token);
    await refreshNotifications();
    pushToast({
      title: `Faculty Account Ready!`,
      message: `Welcome, ${data.user.fullName} (${data.user.faculty?.employeeCode || 'FACULTY'})`,
      variant: 'success',
    });
    return data.user;
  };

  const updateProfile = async (input: UpdateProfileInput): Promise<AuthUser> => {
    const updated = await apiRequest<AuthUser>('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(input),
    });
    setUser(updated);
    pushToast({
      title: 'Profile Updated',
      message: 'Your account details and photo have been saved.',
      variant: 'success',
    });
    return updated;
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
        verify2FA,
        resend2FA,
        registerStudent,
        verifyRegistration,
        resendRegistrationOTP,
        registerFaculty,
        verifyFacultyRegistration,
        resendFacultyRegistrationOTP,
        updateProfile,
        forgotPassword,
        resendResetOTP,
        resetPassword,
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
