import React from 'react';
import { BrainCircuit, ShieldCheck, AlertTriangle } from 'lucide-react';

interface Insight {
  title: string;
  severity: string;
  explanation: string;
  metric: string;
}

export function AIInsightsPanel({
  source,
  summary,
  insights,
}: {
  source: string;
  summary: string;
  insights: Insight[];
}) {
  return (
    <div className="liquid-glass rounded-2xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-violet-500 to-blue-600 flex items-center justify-center text-white">
            <BrainCircuit className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Explainable AI Attendance Insights
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">{summary}</p>
          </div>
        </div>
        <span className="font-mono text-[11px] px-2.5 py-1 rounded-lg bg-violet-500/15 text-violet-600 dark:text-violet-300 border border-violet-500/25">
          {source}
        </span>
      </div>

      <div className="space-y-3">
        {insights.map((item, idx) => (
          <div
            key={idx}
            className="rounded-xl p-3.5 bg-white/50 dark:bg-slate-950/50 border border-slate-200/70 dark:border-white/10 flex items-start justify-between gap-3"
          >
            <div className="flex items-start gap-2.5">
              {item.severity === 'HIGH' ? (
                <AlertTriangle className="h-4 w-4 text-rose-500 mt-0.5 shrink-0" />
              ) : (
                <ShieldCheck className="h-4 w-4 text-cyan-500 mt-0.5 shrink-0" />
              )}
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{item.title}</p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  {item.explanation}
                </p>
              </div>
            </div>
            <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-900/5 dark:bg-white/10 text-slate-800 dark:text-slate-100 shrink-0">
              {item.metric}
            </span>
          </div>
        ))}
      </div>

      <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
        Advisory only: AI anomaly scores assist faculty inspection and never automatically mark a student absent or guilty.
      </p>
    </div>
  );
}
