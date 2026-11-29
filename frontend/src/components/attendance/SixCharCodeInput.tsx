import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Clock, Loader2, ShieldAlert, Send } from 'lucide-react';
import { apiRequest, ApiError } from '../../lib/api';
import { getClientDeviceFingerprint } from '../../lib/device';
import { StatusChip } from '../ui/StatusChip';

interface StudentSessionItem {
  id: string;
  subject: { id: string; code: string; name: string };
  section: { name: string };
  facultyName: string;
  room: string;
  topic?: string | null;
  status: string;
  codeWindowOpen: boolean;
  activeCodeExpiresAt: string | null;
  myRequest: {
    id: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    submittedAt: string;
    rejectionReason?: string | null;
  } | null;
}

export function SixCharCodeInput({
  session,
  studentUsn,
  onSubmitted,
}: {
  session: StudentSessionItem;
  studentUsn?: string;
  onSubmitted: () => void;
}) {
  const [cells, setCells] = useState<string[]>(['', '', '', '', '', '']);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (!session.activeCodeExpiresAt) {
      setSecondsLeft(null);
      return;
    }
    const update = () => {
      const diff = Math.max(
        0,
        Math.ceil((new Date(session.activeCodeExpiresAt!).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(diff);
    };
    update();
    const timer = setInterval(update, 500);
    return () => clearInterval(timer);
  }, [session.activeCodeExpiresAt]);

  const handleChange = (idx: number, raw: string) => {
    const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!cleaned) {
      const next = [...cells];
      next[idx] = '';
      setCells(next);
      return;
    }
    // Handle multi-char paste into a cell
    if (cleaned.length > 1) {
      const next = [...cells];
      for (let i = 0; i < 6 && idx + i < 6; i++) {
        next[idx + i] = cleaned[i] || '';
      }
      setCells(next);
      const focusIdx = Math.min(5, idx + cleaned.length);
      inputsRef.current[focusIdx]?.focus();
      return;
    }
    const next = [...cells];
    next[idx] = cleaned[0];
    setCells(next);
    setErrorMsg(null);
    if (idx < 5) inputsRef.current[idx + 1]?.focus();
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !cells[idx] && idx > 0) {
      inputsRef.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      inputsRef.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowRight' && idx < 5) {
      inputsRef.current[idx + 1]?.focus();
    } else if (e.key === 'Enter') {
      handleSubmit();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData
      .getData('text')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6);
    if (!pasted) return;
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i++) next[i] = pasted[i];
    setCells(next);
    inputsRef.current[Math.min(5, pasted.length - 1)]?.focus();
  };

  const codeString = cells.join('');

  const handleSubmit = async () => {
    if (codeString.length !== 6) {
      setErrorMsg('Enter all 6 characters of the classroom code');
      setShakeKey((k) => k + 1);
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await apiRequest(`/api/sessions/${session.id}/submit-code`, {
        method: 'POST',
        body: JSON.stringify({
          code: codeString,
          deviceFingerprint: getClientDeviceFingerprint(studentUsn),
          wifiSsid: 'RYMEC-CAMPUS-5G',
        }),
      });
      setCells(['', '', '', '', '', '']);
      onSubmitted();
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Submission failed';
      setErrorMsg(msg);
      setShakeKey((k) => k + 1);
    } finally {
      setSubmitting(false);
    }
  };

  // Already submitted -> Waiting for Faculty Approval / Decision state
  if (session.myRequest) {
    return (
      <div className="liquid-glass rounded-2xl p-5 border border-blue-500/25">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <span className="font-mono text-xs font-bold text-blue-500">
              {session.subject.code} • {session.section.name}
            </span>
            <h4 className="text-base font-bold text-slate-900 dark:text-white">
              {session.subject.name}
            </h4>
          </div>
          <StatusChip status={session.myRequest.status} />
        </div>

        {session.myRequest.status === 'PENDING' && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-4 flex items-start gap-3">
            <Clock className="h-5 w-5 text-amber-500 shrink-0 mt-0.5 animate-pulse" />
            <div>
              <p className="text-sm font-bold text-amber-700 dark:text-amber-300">
                Waiting for Faculty Physical Approval
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                Code verified at {new Date(session.myRequest.submittedAt).toLocaleTimeString()}.
                Final PRESENT status is granted only after {session.facultyName} approves your classroom presence.
              </p>
            </div>
          </div>
        )}

        {session.myRequest.status === 'APPROVED' && (
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-4 flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
            <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">
              Faculty verified your presence — Attendance marked PRESENT.
            </p>
          </div>
        )}

        {session.myRequest.status === 'REJECTED' && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-4 flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 text-rose-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-rose-700 dark:text-rose-300">
                Request Rejected: {session.myRequest.rejectionReason || 'Not verified in classroom'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                You may submit a transparent appeal under the Incidents & Appeals tab.
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }

  const isExpired = secondsLeft !== null && secondsLeft <= 0;

  return (
    <div className="liquid-glass-elevated rounded-2xl p-5 border border-blue-500/25">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <span className="font-mono text-xs font-bold text-blue-500">
            {session.subject.code} • Room {session.room}
          </span>
          <h4 className="text-base font-bold text-slate-900 dark:text-white">
            {session.subject.name}
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {session.facultyName} {session.topic ? `• ${session.topic}` : ''}
          </p>
        </div>

        {session.codeWindowOpen && secondsLeft !== null && (
          <span
            className={`font-mono text-xs font-bold px-3 py-1 rounded-full border ${
              secondsLeft <= 15
                ? 'bg-rose-500/15 text-rose-500 border-rose-500/30'
                : 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
            }`}
          >
            {isExpired ? 'CODE EXPIRED' : `WINDOW OPEN • ${secondsLeft}s`}
          </span>
        )}
      </div>

      {!session.codeWindowOpen || isExpired ? (
        <div className="rounded-xl p-4 bg-slate-900/5 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 text-xs text-slate-500 dark:text-slate-400">
          {isExpired
            ? 'The 90-second code window has expired. Wait for faculty to regenerate a new code.'
            : 'Attendance verification opens during the final 10 minutes of class when faculty generates the 6-character token.'}
        </div>
      ) : (
        <div>
          <motion.div
            key={shakeKey}
            animate={shakeKey > 0 ? { x: [-8, 8, -6, 6, -3, 3, 0] } : {}}
            transition={{ duration: 0.35 }}
            onPaste={handlePaste}
            className="flex items-center justify-center gap-2 sm:gap-3 my-3"
          >
            {cells.map((val, idx) => (
              <input
                key={idx}
                ref={(el) => {
                  inputsRef.current[idx] = el;
                }}
                type="text"
                inputMode="text"
                maxLength={6}
                aria-label={`Attendance code character ${idx + 1}`}
                value={val}
                onChange={(e) => handleChange(idx, e.target.value)}
                onKeyDown={(e) => handleKeyDown(idx, e)}
                className="neu-input w-11 h-14 sm:w-13 sm:h-15 text-center font-mono text-xl sm:text-2xl font-bold uppercase tracking-wider focus:border-blue-500"
              />
            ))}
          </motion.div>

          {errorMsg && (
            <p className="text-center text-xs font-semibold text-rose-500 mt-2">{errorMsg}</p>
          )}

          <div className="mt-4 flex justify-center">
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting || codeString.length !== 6}
              className="neu-btn px-6 py-2.5 bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white text-sm flex items-center gap-2 shadow-lg shadow-blue-500/25"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              {submitting ? 'Verifying Token...' : 'Submit Attendance Code'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
