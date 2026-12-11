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
  APPROVED: 'bg-emerald-500/10 text-[#16a34a] dark:text-[#4cc38a] border-emerald-500/20',
  PRESENT: 'bg-emerald-500/10 text-[#16a34a] dark:text-[#4cc38a] border-emerald-500/20',
  PENDING: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20',
  UNDER_REVIEW: 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20',
  REJECTED: 'bg-red-500/10 text-[#dc2626] dark:text-[#e5484d] border-red-500/20',
  REJECTED_REQUEST: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20',
  SUSPECTED_PROXY: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20',
  CONFIRMED_PROXY: 'bg-red-500/15 text-[#dc2626] dark:text-[#e5484d] border-red-500/30 font-medium',
  DENIED: 'bg-red-500/10 text-[#dc2626] dark:text-[#e5484d] border-red-500/20',
  ABSENT: 'bg-[#111827]/5 dark:bg-white/5 text-[#4b5565] dark:text-[#a3a9b8] border-[#111827]/10 dark:border-white/10',
  NOT_SUBMITTED: 'bg-[#111827]/5 dark:bg-white/5 text-[#6b7487] dark:text-[#7a8296] border-[#111827]/10 dark:border-white/10',
  EXCUSED: 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20',
  DISMISSED: 'bg-[#111827]/5 dark:bg-white/5 text-[#6b7487] dark:text-[#7a8296] border-[#111827]/10 dark:border-white/10',
  GPS: 'bg-emerald-500/10 text-[#16a34a] dark:text-[#4cc38a] border-emerald-500/20',
  BARCODE_SCAN: 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20',
  DYNAMIC_CODE: 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20',
  ACTIVE: 'bg-emerald-500/10 text-[#16a34a] dark:text-[#4cc38a] border-emerald-500/20',
  VERIFICATION_OPEN: 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20',
  FINALIZED: 'bg-[#111827]/5 dark:bg-white/5 text-[#6b7487] dark:text-[#7a8296] border-[#111827]/10 dark:border-white/10',
  REGISTERED: 'bg-emerald-500/10 text-[#16a34a] dark:text-[#4cc38a] border-emerald-500/20',
  UNREGISTERED: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20',
  EXCELLENT: 'bg-emerald-500/10 text-[#16a34a] dark:text-[#4cc38a] border-emerald-500/20',
  ON_TRACK: 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20',
  AT_RISK: 'bg-red-500/10 text-[#dc2626] dark:text-[#e5484d] border-red-500/20',
  OUTSIDE_GEOFENCE: 'bg-red-500/10 text-[#dc2626] dark:text-[#e5484d] border-red-500/20',
  POOR_ACCURACY: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20',
  NO_CLASSES: 'bg-[#111827]/5 dark:bg-white/5 text-[#6b7487] dark:text-[#7a8296] border-[#111827]/10 dark:border-white/10',
};

function formatStatusLabel(status: string): string {
  if (status === 'GPS') return 'GPS';
  const words = status.replace(/_/g, ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function StatusChip({ status }: { status: StatusType }) {
  const cls =
    STYLES[status] ||
    'bg-[#111827]/5 dark:bg-white/5 text-[#4b5565] dark:text-[#a3a9b8] border-[#111827]/10 dark:border-white/10';
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium border ${cls}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {formatStatusLabel(status)}
    </span>
  );
}
