import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Shield, Lock, Mail, ArrowRight, Sun, Moon, Sparkles, Cpu } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { ApiError } from '../lib/api';

const DEMO_ACCOUNTS = [
  { role: 'Faculty', email: 'prof.ananya@rymec.edu.in', hint: 'Dr. Ananya Rao (CSE)' },
  { role: 'Student', email: 'student@rymec.edu.in', hint: 'Aarav Sharma • 3VC24CS001' },
  { role: 'Admin', email: 'admin@rymec.edu.in', hint: 'Institution Super Admin' },
  { role: 'Dept Admin', email: 'hod.cse@rymec.edu.in', hint: 'HOD Computer Science' },
];

export function LoginPage() {
  const { login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [email, setEmail] = useState('prof.ananya@rymec.edu.in');
  const [password, setPassword] = useState('AttendX@2026');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await login(email, password);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center p-4 sm:p-8 overflow-hidden">
      {/* Ambient Blobmorphism */}
      <div className="fixed inset-0 -z-10 pointer-events-none">
        <div className="absolute -top-32 left-10 h-96 w-96 rounded-full bg-blue-600/20 blur-[120px]" />
        <div className="absolute bottom-0 right-10 h-96 w-96 rounded-full bg-violet-600/20 blur-[120px]" />
      </div>

      <button
        type="button"
        onClick={toggleTheme}
        aria-label="Toggle theme"
        className="fixed top-5 right-5 p-3 rounded-2xl liquid-glass hover:scale-105 transition-transform"
      >
        {theme === 'dark' ? <Sun className="h-5 w-5 text-amber-400" /> : <Moon className="h-5 w-5" />}
      </button>

      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-6 items-stretch">
        {/* Left Brand & Architecture Showcase */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="liquid-glass rounded-3xl p-7 sm:p-9 flex flex-col justify-between relative overflow-hidden"
        >
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/15 border border-blue-500/30 text-blue-600 dark:text-blue-300 font-mono text-xs mb-5">
              <Sparkles className="h-3.5 w-3.5" /> RYMEC BALLARI • SMART CAMPUS v2.0
            </div>

            <div className="flex items-center gap-3.5 mb-4">
              <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-xl shadow-blue-500/30">
                <Shield className="h-7 w-7" />
              </div>
              <div>
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  RYMEC <span className="text-blue-500">AttendX</span>
                </h1>
                <p className="text-xs font-mono uppercase tracking-widest text-slate-500 dark:text-slate-400">
                  AI-Powered Attendance & Integrity Engine
                </p>
              </div>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mt-4">
              Zero-trust classroom verification combining cryptographically rotating 90-second
              6-character tokens, faculty physical-presence approval, device binding, and
              explainable Scikit-learn proxy anomaly detection.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 mt-8">
            {[
              { title: '90s Dynamic Tokens', desc: 'HMAC-SHA256 hashed 6-char codes' },
              { title: 'Faculty-Assisted', desc: 'Approval required before PRESENT' },
              { title: 'Explainable ML', desc: 'IsolationForest + rules fallback' },
              { title: 'Transparent Appeals', desc: 'Subject-wise incident tracking' },
            ].map((f) => (
              <div
                key={f.title}
                className="rounded-2xl p-3.5 bg-slate-900/5 dark:bg-white/5 border border-slate-200/70 dark:border-white/10"
              >
                <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Cpu className="h-3.5 w-3.5 text-cyan-500" /> {f.title}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{f.desc}</p>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Right Sign-In Card */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="liquid-glass-elevated rounded-3xl p-7 sm:p-9 flex flex-col justify-between"
        >
          <div>
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
              Campus Portal Sign In
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Authenticate with your institutional RYMEC AttendX credentials
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Institutional Email
                </label>
                <div className="relative mt-1.5">
                  <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="neu-input w-full pl-10"
                    placeholder="user@rymec.edu.in"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="neu-input w-full pl-10"
                    placeholder="••••••••"
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-xl p-3 bg-rose-500/15 border border-rose-500/30 text-xs text-rose-500 font-semibold">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="neu-btn w-full py-3 bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white text-sm flex items-center justify-center gap-2 shadow-xl shadow-blue-500/25"
              >
                {submitting ? 'Authenticating...' : 'Enter AttendX Workspace'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>

          <div className="mt-7 pt-5 border-t border-slate-200/70 dark:border-white/10">
            <p className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
              Quick-Fill Demo Role Accounts (Pass: AttendX@2026)
            </p>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword('AttendX@2026');
                  }}
                  className="text-left p-2.5 rounded-xl bg-slate-900/5 dark:bg-white/5 hover:bg-blue-500/15 border border-slate-200/60 dark:border-white/10 transition-colors"
                >
                  <p className="text-xs font-bold text-blue-600 dark:text-blue-400">{acc.role}</p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {acc.hint}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
