import React from 'react';

interface CountdownRingProps {
  remainingSeconds: number;
  totalSeconds?: number;
  size?: number;
}

export function CountdownRing({
  remainingSeconds,
  totalSeconds = 90,
  size = 132,
}: CountdownRingProps) {
  const strokeWidth = 8;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.max(0, Math.min(1, remainingSeconds / totalSeconds));
  const offset = circumference * (1 - pct);

  const color =
    remainingSeconds <= 15
      ? '#F43F5E'
      : remainingSeconds <= 35
      ? '#F59E0B'
      : '#3B82F6';

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-slate-200 dark:text-slate-800"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-300 ease-linear"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-2xl font-bold text-slate-900 dark:text-white">
          {remainingSeconds}s
        </span>
        <span className="text-[10px] uppercase tracking-widest text-slate-500 dark:text-slate-400">
          {remainingSeconds > 0 ? 'TTL LIVE' : 'EXPIRED'}
        </span>
      </div>
    </div>
  );
}
