import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Shield,
  Lock,
  Mail,
  User,
  Hash,
  BookOpen,
  GraduationCap,
  Layers,
  Home,
  ArrowRight,
  Sun,
  Moon,
  Sparkles,
  KeyRound,
  RefreshCw,
  ArrowLeft,
  CheckCircle2,
  Building,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { ApiError } from '../lib/api';

const BRANCHES = [
  { code: 'CSE', name: 'Computer Science & Engineering' },
  { code: 'ECE', name: 'Electronics & Communication' },
  { code: 'MECH', name: 'Mechanical Engineering' },
  { code: 'CIVIL', name: 'Civil Engineering' },
  { code: 'EEE', name: 'Electrical & Electronics' },
  { code: 'AIDS', name: 'Artificial Intelligence & Data Science' },
];

const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];
const SECTIONS = ['A', 'B', 'C', 'D'];
const ACCOMMODATIONS: Array<'Day Scholar' | 'Hostel' | 'PG'> = ['Day Scholar', 'Hostel', 'PG'];

export function LoginPage() {
  const { login, verify2FA, resend2FA, registerStudent, verifyRegistration, resendRegistrationOTP } = useAuth();
  const { theme, toggleTheme } = useTheme();

  // Mode: 'SIGN_IN' or 'REGISTER'
  const [mode, setMode] = useState<'SIGN_IN' | 'REGISTER'>('SIGN_IN');

  // Step: 'FORM' or 'TWO_FACTOR'
  const [step, setStep] = useState<'FORM' | 'TWO_FACTOR'>('FORM');

  // Sign In State
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register State
  const [regName, setRegName] = useState('');
  const [regUsn, setRegUsn] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regBranch, setRegBranch] = useState('CSE');
  const [regSemester, setRegSemester] = useState(5);
  const [regSection, setRegSection] = useState('A');
  const [regAccommodation, setRegAccommodation] = useState<'Day Scholar' | 'Hostel' | 'PG'>('Day Scholar');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');

  // 2FA Verification State
  const [twoFactorToken, setTwoFactorToken] = useState<string | null>(null);
  const [registerToken, setRegisterToken] = useState<string | null>(null);
  const [targetEmail, setTargetEmail] = useState('');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [submitting, setSubmitting] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Cooldown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Handle Sign In Submit
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail || !loginPassword) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await login(loginEmail, loginPassword);
      if (res.require2FA && res.twoFactorToken) {
        setTwoFactorToken(res.twoFactorToken);
        setRegisterToken(null);
        setTargetEmail(res.userEmail || res.email || loginEmail.toLowerCase().trim());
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

  // Handle Registration Submit
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (regPassword !== regConfirmPassword) {
      setError('Passwords do not match. Please re-enter.');
      return;
    }

    if (regPassword.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await registerStudent({
        name: regName,
        usn: regUsn.toUpperCase().trim(),
        email: regEmail.toLowerCase().trim(),
        branch: regBranch,
        semester: Number(regSemester),
        section: regSection,
        accommodation: regAccommodation,
        password: regPassword,
      });

      if (res.require2FA && res.registerToken) {
        setRegisterToken(res.registerToken);
        setTwoFactorToken(null);
        setTargetEmail(res.studentEmail || res.email || regEmail.toLowerCase().trim());
        setStep('TWO_FACTOR');
        setOtpDigits(['', '', '', '', '', '']);
        setResendCooldown(30);
        setTimeout(() => inputRefs.current[0]?.focus(), 150);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Registration failed. Please check your details.');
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

  // Handle OTP Verification Submit (either for login or registration)
  const handleVerifyOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const code = otpDigits.join('');
    if (code.length !== 6) {
      setError('Please enter the full 6-digit verification code.');
      return;
    }

    setVerifyingOtp(true);
    setError(null);

    try {
      if (mode === 'REGISTER' && registerToken) {
        await verifyRegistration(registerToken, code);
      } else if (twoFactorToken) {
        await verify2FA(twoFactorToken, code);
      }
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
    if (resendCooldown > 0) return;
    setResending(true);
    setError(null);
    try {
      if (mode === 'REGISTER' && registerToken) {
        await resendRegistrationOTP(registerToken);
      } else if (twoFactorToken) {
        await resend2FA(twoFactorToken);
      }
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
        className="fixed top-5 right-5 p-3 rounded-2xl liquid-glass hover:scale-105 transition-transform z-20"
      >
        {theme === 'dark' ? <Sun className="h-5 w-5 text-amber-400" /> : <Moon className="h-5 w-5" />}
      </button>

      <div className="max-w-lg w-full mx-auto relative z-10">
        {/* Centered Form Card */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="liquid-glass-elevated rounded-3xl p-6 sm:p-8 flex flex-col justify-between shadow-2xl"
        >
          {/* Header Brand */}
          <div className="flex items-center justify-center gap-3 mb-5">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-blue-500/30">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                RYMEC <span className="text-blue-500">AttendX</span>
              </h1>
              <p className="text-[10px] font-mono uppercase tracking-widest text-slate-500 dark:text-slate-400">
                Ballari • Smart Campus Attendance
              </p>
            </div>
          </div>
          <AnimatePresence mode="wait">
            {step === 'FORM' ? (
              <motion.div
                key="step-form"
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 16 }}
                className="flex-1 flex flex-col justify-between"
              >
                <div>
                  {/* Mode Switcher Tabs */}
                  <div className="flex p-1 rounded-2xl bg-slate-900/5 dark:bg-white/5 border border-slate-200/60 dark:border-white/10 mb-6">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('SIGN_IN');
                        setError(null);
                      }}
                      className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
                        mode === 'SIGN_IN'
                          ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('REGISTER');
                        setError(null);
                      }}
                      className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
                        mode === 'REGISTER'
                          ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      New Student Registration
                    </button>
                  </div>

                  {/* SIGN IN FORM */}
                  {mode === 'SIGN_IN' ? (
                    <div>
                      <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                        Sign In to AttendX
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Enter your institutional email & password to receive your 2-step verification code
                      </p>

                      <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4">
                        <div>
                          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                            Email Address
                          </label>
                          <div className="relative mt-1.5">
                            <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                              type="email"
                              required
                              value={loginEmail}
                              onChange={(e) => setLoginEmail(e.target.value)}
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
                              value={loginPassword}
                              onChange={(e) => setLoginPassword(e.target.value)}
                              className="neu-input w-full pl-10 text-sm"
                              placeholder="Enter password"
                            />
                          </div>
                        </div>

                        {error && (
                          <div className="rounded-xl p-3 bg-rose-500/15 border border-rose-500/30 text-xs text-rose-500 font-medium">
                            {error}
                          </div>
                        )}

                        <button
                          type="submit"
                          disabled={submitting || !loginEmail || !loginPassword}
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
                  ) : (
                    /* STUDENT REGISTRATION FORM */
                    <div>
                      <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                        Student Registration
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Register your student identity to enroll in AttendX and cloud database
                      </p>

                      <form onSubmit={handleRegisterSubmit} className="mt-4 space-y-3.5 max-h-[460px] overflow-y-auto pr-1">
                        {/* Name & USN */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              Full Name
                            </label>
                            <div className="relative mt-1">
                              <User className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                              <input
                                type="text"
                                required
                                value={regName}
                                onChange={(e) => setRegName(e.target.value)}
                                className="neu-input w-full pl-9 py-2 text-xs"
                                placeholder="e.g. Rahul Sharma"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              USN
                            </label>
                            <div className="relative mt-1">
                              <Hash className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                              <input
                                type="text"
                                required
                                value={regUsn}
                                onChange={(e) => setRegUsn(e.target.value.toUpperCase())}
                                className="neu-input w-full pl-9 py-2 text-xs font-mono uppercase"
                                placeholder="3VC24CS..."
                              />
                            </div>
                          </div>
                        </div>

                        {/* Email */}
                        <div>
                          <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                            Email ID
                          </label>
                          <div className="relative mt-1">
                            <Mail className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="email"
                              required
                              value={regEmail}
                              onChange={(e) => setRegEmail(e.target.value)}
                              className="neu-input w-full pl-9 py-2 text-xs"
                              placeholder="student@rymec.edu.in or personal email"
                            />
                          </div>
                        </div>

                        {/* Branch, Semester & Section */}
                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                              <BookOpen className="h-3 w-3" /> Branch
                            </label>
                            <select
                              value={regBranch}
                              onChange={(e) => setRegBranch(e.target.value)}
                              className="neu-input w-full py-2 px-2 text-xs mt-1 bg-transparent"
                            >
                              {BRANCHES.map((b) => (
                                <option key={b.code} value={b.code} className="dark:bg-slate-900 text-slate-900 dark:text-white">
                                  {b.code}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                              <GraduationCap className="h-3 w-3" /> Sem
                            </label>
                            <select
                              value={regSemester}
                              onChange={(e) => setRegSemester(Number(e.target.value))}
                              className="neu-input w-full py-2 px-2 text-xs mt-1 bg-transparent"
                            >
                              {SEMESTERS.map((s) => (
                                <option key={s} value={s} className="dark:bg-slate-900 text-slate-900 dark:text-white">
                                  Sem {s}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                              <Layers className="h-3 w-3" /> Sec
                            </label>
                            <select
                              value={regSection}
                              onChange={(e) => setRegSection(e.target.value)}
                              className="neu-input w-full py-2 px-2 text-xs mt-1 bg-transparent"
                            >
                              {SECTIONS.map((sec) => (
                                <option key={sec} value={sec} className="dark:bg-slate-900 text-slate-900 dark:text-white">
                                  Sec {sec}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {/* Accommodation */}
                        <div>
                          <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1 mb-1.5">
                            <Home className="h-3.5 w-3.5 text-blue-500" /> Accommodation Type
                          </label>
                          <div className="grid grid-cols-3 gap-2">
                            {ACCOMMODATIONS.map((acc) => (
                              <button
                                key={acc}
                                type="button"
                                onClick={() => setRegAccommodation(acc)}
                                className={`py-2 px-1 text-xs font-semibold rounded-xl border transition-all text-center ${
                                  regAccommodation === acc
                                    ? 'bg-blue-600 text-white border-blue-500 shadow-md shadow-blue-500/20'
                                    : 'bg-slate-900/5 dark:bg-white/5 border-slate-200/60 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-blue-400'
                                }`}
                              >
                                {acc}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Password & Confirm */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              Password
                            </label>
                            <div className="relative mt-1">
                              <Lock className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                              <input
                                type="password"
                                required
                                value={regPassword}
                                onChange={(e) => setRegPassword(e.target.value)}
                                className="neu-input w-full pl-9 py-2 text-xs"
                                placeholder="Min 6 chars"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              Confirm Password
                            </label>
                            <div className="relative mt-1">
                              <Lock className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                              <input
                                type="password"
                                required
                                value={regConfirmPassword}
                                onChange={(e) => setRegConfirmPassword(e.target.value)}
                                className="neu-input w-full pl-9 py-2 text-xs"
                                placeholder="Re-enter password"
                              />
                            </div>
                          </div>
                        </div>

                        {error && (
                          <div className="rounded-xl p-2.5 bg-rose-500/15 border border-rose-500/30 text-xs text-rose-500 font-medium">
                            {error}
                          </div>
                        )}

                        <button
                          type="submit"
                          disabled={submitting || !regName || !regUsn || !regEmail || !regPassword}
                          className="neu-btn w-full py-3 bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-xl shadow-blue-500/25 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                        >
                          {submitting ? (
                            <>
                              <RefreshCw className="h-3.5 w-3.5 animate-spin" /> Dispatching Verification Code...
                            </>
                          ) : (
                            <>
                              Register & Get Verification Code <ArrowRight className="h-3.5 w-3.5" />
                            </>
                          )}
                        </button>
                      </form>
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200/60 dark:border-white/10 text-center">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {mode === 'SIGN_IN' ? (
                      <>
                        New Student?{' '}
                        <button
                          type="button"
                          onClick={() => {
                            setMode('REGISTER');
                            setError(null);
                          }}
                          className="font-bold text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          Register Student Account
                        </button>
                      </>
                    ) : (
                      <>
                        Already registered?{' '}
                        <button
                          type="button"
                          onClick={() => {
                            setMode('SIGN_IN');
                            setError(null);
                          }}
                          className="font-bold text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          Sign In here
                        </button>
                      </>
                    )}
                  </p>
                </div>
              </motion.div>
            ) : (
              /* TWO-FACTOR VERIFICATION SCREEN (For both login and registration) */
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
                      setStep('FORM');
                      setError(null);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-blue-500 dark:text-slate-400 mb-4 transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" /> Back to {mode === 'REGISTER' ? 'Registration Form' : 'Sign In'}
                  </button>

                  <div className="h-12 w-12 rounded-2xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-500 mb-3.5">
                    <KeyRound className="h-6 w-6" />
                  </div>

                  <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                    {mode === 'REGISTER' ? 'Verify Registration' : '2-Step Verification'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    A 6-digit authentication security code was dispatched via Gmail SMTP to:
                  </p>
                  <div className="inline-block px-3 py-1 mt-1.5 rounded-lg bg-blue-500/10 border border-blue-500/25 text-xs font-mono font-bold text-blue-600 dark:text-blue-400">
                    {targetEmail}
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
                          <RefreshCw className="h-4 w-4 animate-spin" /> Enrolling to Database...
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-4 w-4" /> {mode === 'REGISTER' ? 'Complete Registration & Enter' : 'Verify & Access Workspace'}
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
