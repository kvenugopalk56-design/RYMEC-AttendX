import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, Lock, Mail, ArrowRight, Sun, Moon, Sparkles, Cpu, KeyRound, RefreshCw, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { ApiError } from '../lib/api';

export function LoginPage() {
  const { login, verify2FA, resend2FA } = useAuth();
  const { theme, toggleTheme } = useTheme();

  // Step 1: Credentials
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 2: 2-Step Authentication (2FA)
  const [step, setStep] = useState<'CREDENTIALS' | 'TWO_FACTOR'>('CREDENTIALS');
  const [twoFactorToken, setTwoFactorToken] = useState<string | null>(null);
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Cooldown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Handle Initial Login Submit (Step 1)
  const handleCredentialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await login(email, password);
      if (res.require2FA && res.twoFactorToken) {
        setTwoFactorToken(res.twoFactorToken);
        setStep('TWO_FACTOR');
        setOtpDigits(['', '', '', '', '', '']);
        setResendCooldown(30);
        setTimeout(() => inputRefs.current[0]?.focus(), 150);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Invalid credentials. Please verify your email and password.');
    } finally {
      setSubmitting(false);
    }
  };

  // Handle OTP digit changes
  const handleOtpChange = (index: number, val: string) => {
    const char = val.slice(-1).replace(/[^0-9]/g, '');
    const newDigits = [...otpDigits];
    newDigits[index] = char;
    setOtpDigits(newDigits);
    setError(null);

    if (char && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/[^0-9]/g, '').slice(0, 6);
    if (!pasted) return;

    const newDigits = [...otpDigits];
    for (let i = 0; i < 6; i++) {
      newDigits[i] = pasted[i] || '';
    }
    setOtpDigits(newDigits);
    const nextIdx = Math.min(pasted.length, 5);
    inputRefs.current[nextIdx]?.focus();
  };

  // Handle OTP Verification Submit (Step 2)
  const handleVerifyOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const code = otpDigits.join('');
    if (code.length !== 6 || !twoFactorToken) {
      setError('Please enter the full 6-digit verification code.');
      return;
    }

    setVerifyingOtp(true);
    setError(null);

    try {
      await verify2FA(twoFactorToken, code);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Invalid verification code. Please check your email.');
    } finally {
      setVerifyingOtp(false);
    }
  };

  // Auto-submit when all 6 digits entered
  useEffect(() => {
    if (step === 'TWO_FACTOR' && otpDigits.every((d) => d !== '')) {
      handleVerifyOtp();
    }
  }, [otpDigits, step]);

  // Handle Resend OTP
  const handleResend = async () => {
    if (!twoFactorToken || resendCooldown > 0) return;
    setResending(true);
    setError(null);
    try {
      await resend2FA(twoFactorToken);
      setResendCooldown(45);
      setOtpDigits(['', '', '', '', '', '']);
      inputRefs.current[0]?.focus();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to resend code. Please try again.');
    } finally {
      setResending(false);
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
              Zero-trust smart classroom attendance platform with two-step email authentication,
              rotating 90-second verification tokens, physical presence validation, and
              explainable proxy anomaly detection.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 mt-8">
            {[
              { title: '2-Step Verification', desc: 'Secure Gmail SMTP 2FA OTP codes' },
              { title: '90s Dynamic Tokens', desc: 'HMAC-SHA256 hashed 6-char codes' },
              { title: 'Faculty-Approved', desc: 'Headcount presence required' },
              { title: 'Neon PostgreSQL', desc: 'Cloud tracking of complete history' },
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

        {/* Right Authentication Card */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="liquid-glass-elevated rounded-3xl p-7 sm:p-9 flex flex-col justify-between"
        >
          <AnimatePresence mode="wait">
            {step === 'CREDENTIALS' ? (
              <motion.div
                key="step-credentials"
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 16 }}
                className="flex-1 flex flex-col justify-between"
              >
                <div>
                  <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                    Campus Portal Sign In
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Enter your institutional credentials to begin two-step authentication
                  </p>

                  <form onSubmit={handleCredentialSubmit} className="mt-6 space-y-4">
                    <div>
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Institutional Email ID
                      </label>
                      <div className="relative mt-1.5">
                        <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="neu-input w-full pl-10 text-sm"
                          placeholder="e.g. prof.ananya@rymec.edu.in"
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
                          className="neu-input w-full pl-10 text-sm"
                          placeholder="Enter your password"
                        />
                      </div>
                    </div>

                    {error && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="rounded-xl p-3 bg-rose-500/15 border border-rose-500/30 text-xs text-rose-500 font-medium"
                      >
                        {error}
                      </motion.div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting || !email || !password}
                      className="neu-btn w-full py-3.5 mt-2 bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-xl shadow-blue-500/25 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                    >
                      {submitting ? (
                        <>
                          <RefreshCw className="h-4 w-4 animate-spin" /> Verifying Credentials...
                        </>
                      ) : (
                        <>
                          Continue with 2-Step Auth <ArrowRight className="h-4 w-4" />
                        </>
                      )}
                    </button>
                  </form>
                </div>

                <div className="mt-8 pt-4 border-t border-slate-200/60 dark:border-white/10 text-center">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    A secure 6-digit verification code will be dispatched to your registered email via Gmail SMTP.
                  </p>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="step-2fa"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                className="flex-1 flex flex-col justify-between"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setStep('CREDENTIALS');
                      setError(null);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-blue-500 dark:text-slate-400 mb-4 transition-colors"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
                  </button>

                  <div className="h-12 w-12 rounded-2xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-500 mb-3.5">
                    <KeyRound className="h-6 w-6" />
                  </div>

                  <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                    2-Step Verification
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    We sent a 6-digit authentication security code to:
                  </p>
                  <div className="inline-block px-3 py-1 mt-1.5 rounded-lg bg-blue-500/10 border border-blue-500/25 text-xs font-mono font-bold text-blue-600 dark:text-blue-400">
                    rymec.ismart12@gmail.com
                  </div>

                  {/* 6 Digit Cells */}
                  <form onSubmit={handleVerifyOtp} className="mt-6 space-y-5">
                    <div>
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-2 text-center">
                        Enter 6-Digit Code
                      </label>
                      <div className="flex justify-between gap-2 max-w-sm mx-auto">
                        {otpDigits.map((digit, idx) => (
                          <input
                            key={idx}
                            ref={(el) => (inputRefs.current[idx] = el)}
                            type="text"
                            inputMode="numeric"
                            maxLength={1}
                            value={digit}
                            onChange={(e) => handleOtpChange(idx, e.target.value)}
                            onKeyDown={(e) => handleKeyDown(idx, e)}
                            onPaste={idx === 0 ? handlePaste : undefined}
                            className="w-11 h-14 sm:w-12 sm:h-16 text-center text-xl sm:text-2xl font-mono font-bold rounded-xl bg-slate-900/5 dark:bg-white/5 border border-slate-300 dark:border-white/15 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 text-slate-900 dark:text-white outline-none transition-all shadow-inner"
                          />
                        ))}
                      </div>
                    </div>

                    {error && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="rounded-xl p-3 bg-rose-500/15 border border-rose-500/30 text-xs text-rose-500 font-medium text-center"
                      >
                        {error}
                      </motion.div>
                    )}

                    <button
                      type="submit"
                      disabled={verifyingOtp || otpDigits.some((d) => !d)}
                      className="neu-btn w-full py-3.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-xl shadow-blue-500/25 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                    >
                      {verifyingOtp ? (
                        <>
                          <RefreshCw className="h-4 w-4 animate-spin" /> Verifying Code...
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-4 w-4" /> Verify & Access Workspace
                        </>
                      )}
                    </button>
                  </form>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-200/60 dark:border-white/10 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Didn't receive the email?</span>
                  <button
                    type="button"
                    onClick={handleResend}
                    disabled={resendCooldown > 0 || resending}
                    className="font-semibold text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-50 disabled:no-underline cursor-pointer"
                  >
                    {resending ? 'Sending...' : resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : 'Resend Code'}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
}
