import React, { useEffect, useState } from 'react';
import { Calculator } from 'lucide-react';
import { apiRequest } from '../../lib/api';

interface SubjectOption {
  subjectId: string;
  code: string;
  name: string;
}

interface SimResult {
  currentTotal: number;
  currentPresent: number;
  currentPct: number;
  projectedTotal: number;
  projectedPresent: number;
  projectedPct: number;
  targetPct: number;
  classesNeededForTarget: number;
  safeClassesCanMiss: number;
}

export function AttendanceSimulator({ subjects }: { subjects: SubjectOption[] }) {
  const [subjectId, setSubjectId] = useState<string>('');
  const [attendNext, setAttendNext] = useState(4);
  const [missNext, setMissNext] = useState(0);
  const [targetPct, setTargetPct] = useState(75);
  const [result, setResult] = useState<SimResult | null>(null);

  useEffect(() => {
    apiRequest<SimResult>('/api/student/simulator', {
      method: 'POST',
      body: JSON.stringify({
        subjectId: subjectId || undefined,
        attendNext,
        missNext,
        targetPct,
      }),
    })
      .then(setResult)
      .catch(() => {});
  }, [subjectId, attendNext, missNext, targetPct]);

  return (
    <div className="liquid-glass rounded-2xl p-5">
      <div className="flex items-center gap-2.5 mb-4">
        <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white">
          <Calculator className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Smart Attendance Simulator
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Forecast how attending or missing upcoming classes impacts your eligibility
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
        <div>
          <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Scope
          </label>
          <select
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            className="neu-input w-full mt-1"
          >
            <option value="">Overall Semester</option>
            {subjects.map((s) => (
              <option key={s.subjectId} value={s.subjectId}>
                {s.code} — {s.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Attend Next: <span className="font-mono text-emerald-500">{attendNext}</span>
          </label>
          <input
            type="range"
            min={0}
            max={25}
            value={attendNext}
            onChange={(e) => setAttendNext(Number(e.target.value))}
            className="w-full mt-3 accent-emerald-500"
          />
        </div>

        <div>
          <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Miss Next: <span className="font-mono text-rose-500">{missNext}</span>
          </label>
          <input
            type="range"
            min={0}
            max={25}
            value={missNext}
            onChange={(e) => setMissNext(Number(e.target.value))}
            className="w-full mt-3 accent-rose-500"
          />
        </div>

        <div>
          <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Target Threshold (%)
          </label>
          <input
            type="number"
            min={50}
            max={99}
            value={targetPct}
            onChange={(e) => setTargetPct(Number(e.target.value))}
            className="neu-input w-full mt-1 font-mono"
          />
        </div>
      </div>

      {result && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl p-3 bg-slate-900/5 dark:bg-white/5 border border-slate-200/60 dark:border-white/10">
            <p className="text-[10px] uppercase text-slate-500">Current</p>
            <p className="font-mono text-xl font-bold text-slate-900 dark:text-white">
              {result.currentPct}%
            </p>
            <p className="text-[11px] text-slate-400">
              {result.currentPresent}/{result.currentTotal} classes
            </p>
          </div>
          <div className="rounded-xl p-3 bg-blue-500/10 border border-blue-500/25">
            <p className="text-[10px] uppercase text-blue-500">Projected</p>
            <p
              className={`font-mono text-xl font-bold ${
                result.projectedPct >= result.targetPct ? 'text-emerald-500' : 'text-rose-500'
              }`}
            >
              {result.projectedPct}%
            </p>
            <p className="text-[11px] text-slate-400">
              {result.projectedPresent}/{result.projectedTotal} classes
            </p>
          </div>
          <div className="rounded-xl p-3 bg-slate-900/5 dark:bg-white/5 border border-slate-200/60 dark:border-white/10">
            <p className="text-[10px] uppercase text-slate-500">Safe Margin</p>
            <p className="font-mono text-xl font-bold text-cyan-500">
              {result.safeClassesCanMiss}
            </p>
            <p className="text-[11px] text-slate-400">classes can miss</p>
          </div>
          <div className="rounded-xl p-3 bg-slate-900/5 dark:bg-white/5 border border-slate-200/60 dark:border-white/10">
            <p className="text-[10px] uppercase text-slate-500">Recovery Needed</p>
            <p className="font-mono text-xl font-bold text-amber-500">
              {result.classesNeededForTarget}
            </p>
            <p className="text-[11px] text-slate-400">consecutive classes</p>
          </div>
        </div>
      )}
    </div>
  );
}
