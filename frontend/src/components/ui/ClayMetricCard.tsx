import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { LucideIcon } from 'lucide-react';

interface ClayMetricCardProps {
  label: string;
  value: number;
  suffix?: string;
  subtitle?: string;
  icon: LucideIcon;
  accent?: 'blue' | 'violet' | 'emerald' | 'amber' | 'rose' | 'cyan';
}

const ACCENT_MAP = {
  blue: 'from-blue-500 to-indigo-600 text-blue-500 dark:text-blue-400',
  violet: 'from-violet-500 to-purple-600 text-violet-500 dark:text-violet-400',
  emerald: 'from-emerald-500 to-teal-600 text-emerald-500 dark:text-emerald-400',
  amber: 'from-amber-500 to-orange-600 text-amber-500 dark:text-amber-400',
  rose: 'from-rose-500 to-red-600 text-rose-500 dark:text-rose-400',
  cyan: 'from-cyan-500 to-sky-600 text-cyan-500 dark:text-cyan-400',
};

export function ClayMetricCard({
  label,
  value,
  suffix = '',
  subtitle,
  icon: Icon,
  accent = 'blue',
}: ClayMetricCardProps) {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    const start = 0;
    const end = value;
    const duration = 550;
    const startTime = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = start + (end - start) * eased;
      setDisplayValue(Number.isInteger(end) ? Math.round(current) : Number(current.toFixed(1)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  const gradient = ACCENT_MAP[accent].split(' ').slice(0, 2).join(' ');

  return (
    <motion.div
      whileHover={{ y: -3 }}
      transition={{ duration: 0.18 }}
      className="clay-card p-5 relative overflow-hidden"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {label}
          </p>
          <p className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white font-mono">
            {displayValue}
            {suffix}
          </p>
          {subtitle && (
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
          )}
        </div>
        <div
          className={`h-12 w-12 rounded-2xl bg-gradient-to-br ${gradient} flex items-center justify-center text-white shadow-lg shrink-0`}
        >
          <Icon className="h-6 w-6" />
        </div>
      </div>
      <div className={`mt-4 h-1 w-12 rounded-full bg-gradient-to-r ${gradient} opacity-80`} />
    </motion.div>
  );
}
