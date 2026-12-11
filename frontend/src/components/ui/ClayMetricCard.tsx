import React, { useEffect, useState } from 'react';
import { LucideIcon } from 'lucide-react';

interface ClayMetricCardProps {
  label: string;
  value: number;
  suffix?: string;
  subtitle?: string;
  icon: LucideIcon;
  accent?: 'blue' | 'violet' | 'emerald' | 'amber' | 'rose' | 'cyan';
}

export function ClayMetricCard({
  label,
  value,
  suffix = '',
  subtitle,
  icon: Icon,
}: ClayMetricCardProps) {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    const start = 0;
    const end = value;
    const duration = 380;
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

  return (
    <div className="clay-card p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-[#4b5565] dark:text-[#a3a9b8]">
          {label}
        </p>
        <Icon className="h-4 w-4 text-[#6b7487] dark:text-[#7a8296] shrink-0" strokeWidth={1.5} />
      </div>
      <p className="mt-2 text-[28px] leading-none font-medium tracking-tight text-[#111827] dark:text-[#eef0f5] font-mono tabular-nums">
        {displayValue}
        {suffix}
      </p>
      {subtitle && (
        <p className="mt-2 text-xs text-[#6b7487] dark:text-[#7a8296]">{subtitle}</p>
      )}
    </div>
  );
}
