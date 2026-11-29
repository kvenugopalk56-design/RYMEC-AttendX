import React from 'react';
import { CalendarDays } from 'lucide-react';

interface CalendarEntry {
  id: string;
  date: string;
  subjectCode: string;
  subjectName: string;
  status: 'PRESENT' | 'ABSENT' | 'EXCUSED';
}

export function AttendanceCalendar({ entries }: { entries: CalendarEntry[] }) {
  // Group entries by date descending
  const byDate = new Map<string, CalendarEntry[]>();
  for (const e of entries) {
    const arr = byDate.get(e.date) ?? [];
    arr.push(e);
    byDate.set(e.date, arr);
  }

  const dates = [...byDate.entries()].sort(([a], [b]) => b.localeCompare(a)).slice(0, 14);

  return (
    <div className="liquid-glass rounded-2xl p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-5 w-5 text-blue-500" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Attendance Calendar (Recent Sessions)
          </h3>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Present
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Absent
          </span>
        </div>
      </div>

      {dates.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
          No finalized attendance records logged yet.
        </p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
          {dates.map(([date, list]) => {
            const allPresent = list.every((x) => x.status !== 'ABSENT');
            const someAbsent = list.some((x) => x.status === 'ABSENT');
            return (
              <div
                key={date}
                className={`rounded-xl p-2.5 border transition-colors ${
                  allPresent
                    ? 'bg-emerald-500/10 border-emerald-500/25'
                    : someAbsent
                    ? 'bg-rose-500/10 border-rose-500/25'
                    : 'bg-slate-500/10 border-slate-500/25'
                }`}
              >
                <p className="font-mono text-[11px] font-bold text-slate-800 dark:text-slate-100">
                  {new Date(date + 'T00:00:00').toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  })}
                </p>
                <div className="mt-1.5 space-y-1">
                  {list.map((item) => (
                    <div key={item.id} className="flex items-center justify-between text-[10px]">
                      <span className="font-mono text-slate-600 dark:text-slate-300">
                        {item.subjectCode}
                      </span>
                      <span
                        className={`font-bold ${
                          item.status === 'ABSENT' ? 'text-rose-500' : 'text-emerald-500'
                        }`}
                      >
                        {item.status === 'ABSENT' ? 'A' : 'P'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
