import React from 'react';
import { Terminal } from 'lucide-react';
import { TerminalEntry } from '../../types';

const LEVEL_STYLES: Record<TerminalEntry['level'], string> = {
  OK: 'text-emerald-400',
  INFO: 'text-cyan-400',
  WARN: 'text-amber-400',
  ALERT: 'text-rose-400 font-semibold',
};

export function TerminalActivityFeed({ logs }: { logs: TerminalEntry[] }) {
  return (
    <div className="terminal-panel p-4">
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-cyan-400" />
          <span className="text-xs font-semibold tracking-wider uppercase text-slate-200">
            Live Integrity & Verification Stream
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] text-emerald-400">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          STREAMING
        </div>
      </div>

      <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
        {logs.map((log) => (
          <div key={log.id} className="flex items-start gap-2 leading-relaxed">
            <span className="text-slate-500 shrink-0">
              {new Date(log.timestamp).toLocaleTimeString([], {
                hour12: false,
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}
            </span>
            <span className={`shrink-0 ${LEVEL_STYLES[log.level]}`}>[{log.level}]</span>
            <span className="text-violet-400 shrink-0">{log.source}</span>
            <span className="text-slate-300 break-words">{log.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
