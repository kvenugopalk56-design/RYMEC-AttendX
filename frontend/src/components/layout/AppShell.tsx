import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bell,
  LogOut,
  Menu,
  Moon,
  Shield,
  Sun,
  Wifi,
  X,
  CheckCheck,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { ProfileModal } from '../profile/ProfileModal';

export interface NavTab {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

interface AppShellProps {
  tabs: NavTab[];
  activeTab: string;
  onTabChange: (id: string) => void;
  children: React.ReactNode;
}

export function AppShell({ tabs, activeTab, onTabChange, children }: AppShellProps) {
  const {
    user,
    logout,
    socketConnected,
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    toasts,
    dismissToast,
  } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const initials = (user?.fullName || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  return (
    <div className="min-h-screen relative overflow-x-hidden">
      {/* Subtle Blobmorphism Ambient Layer */}
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <div className="absolute -top-32 -left-32 h-[440px] w-[440px] rounded-full bg-blue-600/15 dark:bg-blue-600/20 blur-[120px]" />
        <div className="absolute top-1/3 -right-32 h-[420px] w-[420px] rounded-full bg-violet-600/12 dark:bg-violet-600/18 blur-[120px]" />
        <div className="absolute -bottom-32 left-1/3 h-[360px] w-[360px] rounded-full bg-cyan-500/10 dark:bg-cyan-500/12 blur-[120px]" />
      </div>

      {/* Liquid Glass Top Navbar */}
      <header className="sticky top-0 z-40 px-3 sm:px-6 pt-3">
        <div className="liquid-glass rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl hover:bg-slate-900/5 dark:hover:bg-white/10"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/25">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold tracking-tight text-base sm:text-lg text-slate-900 dark:text-white">
                  RYMEC <span className="text-blue-500">AttendX</span>
                </span>
                <span className="hidden sm:inline-block font-mono text-[10px] px-2 py-0.5 rounded-md bg-blue-500/15 text-blue-600 dark:text-blue-300 border border-blue-500/25 uppercase">
                  {user?.role.replace('_', ' ')}
                </span>
              </div>
              <p className="hidden sm:block text-[11px] text-slate-500 dark:text-slate-400">
                Smart Campus Attendance & Integrity Platform
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div
              className={`hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono border ${
                socketConnected
                  ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30'
                  : 'bg-blue-500/10 text-blue-500 border-blue-500/30'
              }`}
            >
              {socketConnected ? <Wifi className="h-3.5 w-3.5" /> : <Wifi className="h-3.5 w-3.5" />}
              {socketConnected ? 'CLOUD SYNC' : 'ONLINE'}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle dark/light theme"
              className="p-2.5 rounded-xl bg-slate-900/5 dark:bg-white/5 hover:bg-slate-900/10 dark:hover:bg-white/10 border border-slate-200/70 dark:border-white/10 transition-colors"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-700" />}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Notifications"
                className="p-2.5 rounded-xl bg-slate-900/5 dark:bg-white/5 hover:bg-slate-900/10 dark:hover:bg-white/10 border border-slate-200/70 dark:border-white/10 relative"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    className="absolute right-0 mt-2 w-80 sm:w-96 liquid-glass-elevated rounded-2xl p-4 z-50"
                  >
                    <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-200/70 dark:border-white/10">
                      <span className="text-xs font-bold uppercase tracking-wider">
                        Notification Center
                      </span>
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-[11px] text-blue-500 hover:underline flex items-center gap-1"
                      >
                        <CheckCheck className="h-3.5 w-3.5" /> Mark all read
                      </button>
                    </div>
                    <div className="space-y-2 max-h-72 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="text-xs text-slate-500 py-4 text-center">No notifications</p>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => markNotificationRead(n.id)}
                            className={`w-full text-left p-2.5 rounded-xl border transition-colors ${
                              n.isRead
                                ? 'bg-transparent border-slate-200/50 dark:border-white/5 opacity-70'
                                : 'bg-blue-500/10 border-blue-500/25'
                            }`}
                          >
                            <p className="text-xs font-bold text-slate-900 dark:text-white">
                              {n.title}
                            </p>
                            <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                              {n.message}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="flex items-center gap-2 pl-2 border-l border-slate-200/70 dark:border-white/10">
              <button
                type="button"
                onClick={() => setProfileOpen(true)}
                title="Open Profile & Account Settings"
                className="flex items-center gap-2.5 p-1 pr-2.5 rounded-xl hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors text-left"
              >
                {user?.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.fullName}
                    className="h-8 w-8 rounded-xl object-cover border border-blue-500/40"
                  />
                ) : (
                  <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center text-white text-xs font-bold">
                    {initials || <UserIcon className="h-4 w-4" />}
                  </div>
                )}
                <div className="hidden sm:block text-right">
                  <p className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                    {user?.fullName}
                  </p>
                  <p className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                    {user?.student?.usn || user?.faculty?.employeeCode || user?.email}
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={logout}
                title="Sign out"
                className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/10 transition-colors"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <div className="px-3 sm:px-6 py-5 grid grid-cols-1 lg:grid-cols-[248px_1fr] gap-5 max-w-[1600px] mx-auto">
        {/* Desktop Floating Glass Sidebar */}
        <aside className="hidden lg:block">
          <div className="liquid-glass rounded-2xl p-3 sticky top-24 space-y-1.5">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                    active
                      ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow-lg shadow-blue-500/20'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/5'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    {tab.label}
                  </span>
                  {tab.badge !== undefined && tab.badge > 0 && (
                    <span
                      className={`font-mono text-[11px] px-1.5 py-0.5 rounded-md ${
                        active ? 'bg-white/20 text-white' : 'bg-rose-500/15 text-rose-500'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </aside>

        {/* Mobile Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm lg:hidden"
            >
              <motion.div
                initial={{ x: -260 }}
                animate={{ x: 0 }}
                exit={{ x: -260 }}
                className="w-64 h-full liquid-glass-elevated p-4 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-extrabold text-base">RYMEC AttendX</span>
                    <button type="button" onClick={() => setMobileMenuOpen(false)}>
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {tabs.map((tab) => {
                      const Icon = tab.icon;
                      const active = tab.id === activeTab;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => {
                            onTabChange(tab.id);
                            setMobileMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold ${
                            active
                              ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <Icon className="h-4 w-4" />
                            {tab.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setProfileOpen(true);
                    }}
                    className="w-full py-2.5 rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-300 font-semibold text-sm flex items-center justify-center gap-2"
                  >
                    <UserIcon className="h-4 w-4" /> My Profile & Photo
                  </button>
                  <button
                    type="button"
                    onClick={logout}
                    className="w-full py-2.5 rounded-xl bg-rose-500/15 text-rose-500 font-semibold text-sm flex items-center justify-center gap-2"
                  >
                    <LogOut className="h-4 w-4" /> Sign Out
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main View */}
        <main className="min-w-0">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
          >
            {children}
          </motion.div>
        </main>
      </div>

      {/* Live Toast Notifications */}
      <div className="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm w-full px-4 sm:px-0 pointer-events-none">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: 40 }}
              className="pointer-events-auto liquid-glass-elevated rounded-2xl p-3.5 border-l-4 border-l-blue-500 flex items-start justify-between gap-2"
            >
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">{t.title}</p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">{t.message}</p>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="text-slate-400 hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
    </div>
  );
}
