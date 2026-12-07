import React from 'react';

type StatusType =
  | 'APPROVED'
  | 'PRESENT'
  | 'PENDING'
  | 'REJECTED'
  | 'ABSENT'
  | 'EXCUSED'
  | 'NOT_SUBMITTED'
  | 'REJECTED_REQUEST'
  | 'SUSPECTED_PROXY'
  | 'CONFIRMED_PROXY'
  | 'DISMISSED'
  | 'UNDER_REVIEW'
  | 'DENIED'
  | string;

const STYLES: Record<string, string> = {
  APPROVED: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  PRESENT: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  PENDING: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  UNDER_REVIEW: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
  REJECTED: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
  REJECTED_REQUEST: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  SUSPECTED_PROXY: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30',
  CONFIRMED_PROXY: 'bg-rose-600/20 text-rose-700 dark:text-rose-300 border-rose-500/50 font-bold',
  DENIED: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
  ABSENT: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30',
  NOT_SUBMITTED: 'bg-slate-500/10 text-slate-500 dark:text-slate-400 border-slate-400/25',
  EXCUSED: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30',
  DISMISSED: 'bg-slate-500/15 text-slate-600 dark:text-slate-400 border-slate-500/30',
  GPS: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  BARCODE_SCAN: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30',
  DYNAMIC_CODE: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
  ACTIVE: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  VERIFICATION_OPEN: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30',
  FINALIZED: 'bg-slate-500/15 text-slate-600 dark:text-slate-400 border-slate-500/30',
  REGISTERED: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  UNREGISTERED: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
};

export function StatusChip({ status }: { status: StatusType }) {
  const cls = STYLES[status] || 'bg-slate-500/15 text-slate-500 border-slate-500/30';
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wide border ${cls}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {status.replace(/_/g, ' ')}
    </span>
  );
}
