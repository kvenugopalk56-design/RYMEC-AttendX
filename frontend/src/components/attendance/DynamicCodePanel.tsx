import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Copy, Check, RefreshCw, ShieldAlert, KeyRound, Users } from 'lucide-react';
import { CountdownRing } from '../ui/CountdownRing';
import { ClassSessionItem } from '../../types';

interface DynamicCodePanelProps {
  session: ClassSessionItem;
  activeCode: string | null;
  expiresAt: string | null;
  liveSubmissionsCount: number;
  generating: boolean;
  onGenerate: () => void;
}

export function DynamicCodePanel({
  session,
  activeCode,
  expiresAt,
  liveSubmissionsCount,
  generating,
  onGenerate,
}: DynamicCodePanelProps) {
  const [remaining, setRemaining] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!expiresAt) {
      setRemaining(0);
      return;
    }
    const update = () => {
      const diff = Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 1000));
      setRemaining(diff);
    };
    update();
    const timer = setInterval(update, 250);
    return () => clearInterval(timer);
  }, [expiresAt]);

  const isExpired = Boolean(expiresAt) && remaining <= 0;

  const handleCopy = async () => {
    if (!activeCode) return;
    await navigator.clipboard.writeText(activeCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="liquid-glass-elevated rounded-3xl p-6 relative overflow-hidden border border-blue-500/25">
      <div className="absolute -top-24 -right-24 h-56 w-56 rounded-full bg-blue-500/15 blur-3xl pointer-events-none" />
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-md bg-blue-500/15 text-blue-600 dark:text-blue-300 font-mono text-xs font-bold border border-blue-500/30">
              {session.subject.code}
            </span>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
              {session.section.name} • Room {session.room}
            </span>
          </div>
          <h3 className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
            {session.subject.name}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Session ID: <span className="font-mono">{session.id.slice(0, 12)}</span> • Status:{' '}
            <span className="font-semibold text-cyan-500">{session.status}</span>
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-3.5 py-2 rounded-xl bg-slate-900/5 dark:bg-white/5 border border-slate-200 dark:border-white/10 flex items-center gap-2">
            <Users className="h-4 w-4 text-emerald-500" />
            <div>
              <p className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Submissions
              </p>
              <p className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                {liveSubmissionsCount}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-6 items-center">
        <div className="rounded-2xl bg-slate-950/90 dark:bg-black/60 border border-blue-500/30 p-5 flex flex-col items-center justify-center min-h-[148px]">
          <AnimatePresence mode="wait">
            {activeCode && !isExpired ? (
              <motion.div
                key={activeCode}
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                className="flex flex-col items-center"
              >
                <span className="text-[11px] font-mono uppercase tracking-[0.25em] text-cyan-400 mb-3">
                  ACTIVE VERIFICATION TOKEN (90S TTL)
                </span>
                <div className="flex items-center gap-2 sm:gap-3">
                  {activeCode.split('').map((ch, idx) => (
                    <motion.span
                      key={idx}
                      initial={{ y: 8, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ delay: idx * 0.04 }}
                      className="w-11 h-14 sm:w-14 sm:h-16 rounded-xl bg-gradient-to-b from-slate-800 to-slate-900 border border-blue-400/40 shadow-[0_0_20px_rgba(59,130,246,0.22)] flex items-center justify-center font-mono text-2xl sm:text-3xl font-extrabold text-white tracking-wider"
                    >
                      {ch}
                    </motion.span>
                  ))}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="idle"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-center py-3"
              >
                {isExpired ? (
                  <div className="flex flex-col items-center gap-1.5 text-rose-400">
                    <ShieldAlert className="h-7 w-7" />
                    <p className="font-mono text-sm font-bold">CODE EXPIRED</p>
                    <p className="text-xs text-slate-400">
                      Generate a fresh 6-character token to reopen submissions
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-1.5 text-slate-400">
                    <KeyRound className="h-7 w-7 text-blue-400" />
                    <p className="font-mono text-sm font-semibold text-slate-200">
                      READY TO GENERATE CODE
                    </p>
                    <p className="text-xs text-slate-400">
                      Cryptographically random 6-char A–Z / 0–9 token • 90s validity
                    </p>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onGenerate}
              disabled={generating || session.status === 'FINALIZED'}
              className="neu-btn px-4 py-2 bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white text-xs flex items-center gap-2 shadow-lg shadow-blue-500/25"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${generating ? 'animate-spin' : ''}`} />
              {activeCode && !isExpired ? 'Regenerate Code' : 'Generate 6-Char Code'}
            </button>

            {activeCode && !isExpired && (
              <button
                type="button"
                onClick={handleCopy}
                className="neu-btn px-3.5 py-2 bg-white/10 hover:bg-white/20 text-slate-200 text-xs flex items-center gap-1.5 border border-white/15"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy Code'}
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col items-center justify-center">
          <CountdownRing remainingSeconds={remaining} totalSeconds={90} size={136} />
        </div>
      </div>
    </div>
  );
}
