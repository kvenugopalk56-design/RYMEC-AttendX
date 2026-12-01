import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  KeyRound,
  Calculator,
  Calendar,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Clock,
  Percent,
  Smartphone,
  QrCode,
  Send,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { apiRequest, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { getClientDeviceFingerprint } from '../lib/device';
import { AppShell, NavTab } from '../components/layout/AppShell';
import { ClayMetricCard } from '../components/ui/ClayMetricCard';
import { StatusChip } from '../components/ui/StatusChip';
import { SixCharCodeInput } from '../components/attendance/SixCharCodeInput';
import { AttendanceCalendar } from '../components/attendance/AttendanceCalendar';
import { AttendanceSimulator } from '../components/attendance/AttendanceSimulator';
import { AppealItem, IncidentItem } from '../types';

interface StudentDashboardData {
  profile: {
    id: string;
    usn: string;
    fullName: string;
    email: string;
    barcodeToken?: string | null;
    department: { code: string; name: string };
    section: { name: string; semester: { label: string } };
    devices: Array<{ id: string; deviceFingerprint: string; deviceLabel: string; status: string }>;
  };
  summary: {
    totalClasses: number;
    presentClasses: number;
    absentClasses: number;
    overallPercentage: number;
    pendingCount: number;
  };
  subjectStats: Array<{
    subjectId: string;
    code: string;
    name: string;
    facultyName: string;
    minRequiredPct: number;
    totalClasses: number;
    presentClasses: number;
    absentClasses: number;
    percentage: number;
    belowThreshold: boolean;
  }>;
  calendarEntries: Array<{
    id: string;
    date: string;
    subjectCode: string;
    subjectName: string;
    status: 'PRESENT' | 'ABSENT' | 'EXCUSED';
  }>;
  timetable: Array<{
    id: string;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    room: string;
    subject: { code: string; name: string };
    faculty: { user: { fullName: string } };
  }>;
  sessions: Array<{
    id: string;
    subject: { id: string; code: string; name: string };
    section: { name: string };
    facultyName: string;
    room: string;
    topic?: string | null;
    status: string;
    codeWindowOpen: boolean;
    activeCodeExpiresAt: string | null;
    myRequest: {
      id: string;
      status: 'PENDING' | 'APPROVED' | 'REJECTED';
      submittedAt: string;
      rejectionReason?: string | null;
    } | null;
  }>;
  incidents: IncidentItem[];
  appeals: AppealItem[];
}

const DAYS = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function StudentDashboard() {
  const { socket, pushToast } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const [appealTarget, setAppealTarget] = useState<IncidentItem | null>(null);
  const [appealStatement, setAppealStatement] = useState('');
  const [appealNote, setAppealNote] = useState('');

  const loadDashboard = useCallback(async () => {
    try {
      const res = await apiRequest<StudentDashboardData>('/api/student/dashboard');
      setData(res);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    const onFocus = () => loadDashboard();
    window.addEventListener('focus', onFocus);

    if (socket) {
      const onRefresh = () => loadDashboard();
      socket.on('session:code_rotated', onRefresh);
      socket.on('session:student_reviewed', onRefresh);
      socket.on('session:finalized', onRefresh);
      socket.on('notification:new', onRefresh);
      return () => {
        window.removeEventListener('focus', onFocus);
        socket.off('session:code_rotated', onRefresh);
        socket.off('session:student_reviewed', onRefresh);
        socket.off('session:finalized', onRefresh);
        socket.off('notification:new', onRefresh);
      };
    }

    // Serverless cloud fallback: poll every 5s so new sessions & 90s codes appear immediately
    const poll = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadDashboard();
      }
    }, 5000);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.clearInterval(poll);
    };
  }, [socket, loadDashboard]);

  const handleCheckInSignal = async (sessionId: string) => {
    try {
      await apiRequest(`/api/sessions/${sessionId}/entry-scan`, {
        method: 'POST',
        body: JSON.stringify({
          method: 'CLASSROOM_QR',
          wifiSsid: 'RYMEC-CAMPUS-5G',
        }),
      });
      pushToast({
        title: 'Classroom Presence Signal Logged',
        message: 'Campus Wi-Fi + Classroom QR evidence recorded.',
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Check-In Failed',
        message: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  const handleAppealSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appealTarget) return;
    try {
      await apiRequest('/api/student/appeals', {
        method: 'POST',
        body: JSON.stringify({
          incidentId: appealTarget.id,
          statement: appealStatement,
          supportingNote: appealNote || undefined,
        }),
      });
      setAppealTarget(null);
      setAppealStatement('');
      setAppealNote('');
      await loadDashboard();
      pushToast({
        title: 'Appeal Submitted',
        message: 'Faculty and department reviewers have been notified.',
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Appeal Failed',
        message: err instanceof ApiError ? err.message : 'Unable to submit appeal',
        variant: 'error',
      });
    }
  };

  const openCodeCount = data?.sessions.filter((s) => s.codeWindowOpen).length ?? 0;

  const tabs: NavTab[] = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'submit', label: 'Submit Code', icon: KeyRound, badge: openCodeCount },
    { id: 'simulator', label: 'Simulator & Calendar', icon: Calculator },
    { id: 'timetable', label: 'Timetable', icon: Calendar },
    {
      id: 'incidents',
      label: 'Incidents & Appeals',
      icon: ShieldAlert,
      badge: data?.incidents.length ?? 0,
    },
  ];

  return (
    <AppShell tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab}>
      {loading || !data ? (
        <div className="liquid-glass rounded-2xl p-10 text-center text-sm text-slate-500">
          Loading student workspace...
        </div>
      ) : (
        <div className="space-y-5">
          {/* Welcome Banner */}
          <div className="liquid-glass rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-blue-500/15 text-blue-600 dark:text-blue-300 border border-blue-500/25">
                  {data.profile.usn}
                </span>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {data.profile.department.code} • {data.profile.section.name} •{' '}
                  {data.profile.section.semester.label}
                </span>
              </div>
              <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white mt-2">
                Welcome back, {data.profile.fullName}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Registered Device:{' '}
                <span className="font-mono text-emerald-500">
                  {getClientDeviceFingerprint(data.profile.usn)}
                </span>
              </p>
            </div>

            {openCodeCount > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('submit')}
                className="neu-btn px-5 py-3 bg-gradient-to-r from-emerald-600 to-cyan-600 text-white text-xs flex items-center gap-2 shadow-lg animate-pulse"
              >
                <KeyRound className="h-4 w-4" />
                {openCodeCount} Active Code Window Open — Submit Now
              </button>
            )}
          </div>

          {activeTab === 'overview' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <ClayMetricCard
                  label="Overall Attendance"
                  value={data.summary.overallPercentage}
                  suffix="%"
                  subtitle="Target minimum: 75.0%"
                  icon={Percent}
                  accent={data.summary.overallPercentage >= 75 ? 'emerald' : 'rose'}
                />
                <ClayMetricCard
                  label="Present Classes"
                  value={data.summary.presentClasses}
                  subtitle={`Out of ${data.summary.totalClasses} finalized`}
                  icon={CheckCircle2}
                  accent="blue"
                />
                <ClayMetricCard
                  label="Absent Classes"
                  value={data.summary.absentClasses}
                  subtitle="Finalized non-present sessions"
                  icon={XCircle}
                  accent="rose"
                />
                <ClayMetricCard
                  label="Pending Approvals"
                  value={data.summary.pendingCount}
                  subtitle="Awaiting faculty verification"
                  icon={Clock}
                  accent="amber"
                />
              </div>

              {/* Quick Active Sessions */}
              {data.sessions.length > 0 && (
                <div className="space-y-3">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                    Active & Today&apos;s Class Sessions
                  </h2>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {data.sessions.map((s) => (
                      <div key={s.id} className="space-y-2">
                        <SixCharCodeInput
                          session={s}
                          studentUsn={data.profile.usn}
                          onSubmitted={loadDashboard}
                        />
                        {s.status !== 'FINALIZED' && !s.myRequest && (
                          <button
                            type="button"
                            onClick={() => handleCheckInSignal(s.id)}
                            className="neu-btn px-3 py-1.5 text-[11px] bg-slate-900/5 dark:bg-white/5 border border-slate-200/60 dark:border-white/10 text-slate-600 dark:text-slate-300 flex items-center gap-1.5"
                          >
                            <QrCode className="h-3.5 w-3.5 text-cyan-500" /> Log Supporting Classroom QR / Wi-Fi Signal
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Subject-wise Breakdown + Chart */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                <div className="liquid-glass rounded-2xl p-5">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
                    Subject-Wise Attendance Breakdown
                  </h3>
                  <div className="space-y-3">
                    {data.subjectStats.map((sub) => (
                      <div
                        key={sub.subjectId}
                        className="rounded-xl p-3.5 bg-slate-900/5 dark:bg-white/5 border border-slate-200/60 dark:border-white/10"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <span className="font-mono text-xs font-bold text-blue-500">
                              {sub.code}
                            </span>
                            <p className="text-sm font-bold text-slate-900 dark:text-white">
                              {sub.name}
                            </p>
                            <p className="text-[11px] text-slate-500">{sub.facultyName}</p>
                          </div>
                          <div className="text-right">
                            <p
                              className={`font-mono text-lg font-extrabold ${
                                sub.belowThreshold ? 'text-rose-500' : 'text-emerald-500'
                              }`}
                            >
                              {sub.percentage}%
                            </p>
                            <p className="font-mono text-[11px] text-slate-400">
                              {sub.presentClasses}/{sub.totalClasses}
                            </p>
                          </div>
                        </div>
                        <div className="mt-2.5 h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              sub.belowThreshold
                                ? 'bg-rose-500'
                                : 'bg-gradient-to-r from-blue-500 to-emerald-500'
                            }`}
                            style={{ width: `${Math.min(100, sub.percentage)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="liquid-glass rounded-2xl p-5">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
                    Subject Attendance Comparison
                  </h3>
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={data.subjectStats}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                        <XAxis dataKey="code" stroke="#94a3b8" fontSize={12} />
                        <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={12} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: 'rgba(15,23,42,0.9)',
                            borderColor: 'rgba(255,255,255,0.15)',
                            borderRadius: '12px',
                            color: '#f8fafc',
                          }}
                        />
                        <Bar dataKey="percentage" fill="#3B82F6" radius={[8, 8, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === 'submit' && (
            <div className="space-y-4">
              <div className="liquid-glass rounded-2xl p-5 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">Dynamic 6-Character Code Submission</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Submitting a valid code creates a PENDING verification request. Attendance becomes PRESENT only after faculty approval.
                  </p>
                </div>
                <Smartphone className="h-6 w-6 text-blue-500 shrink-0" />
              </div>

              {data.sessions.length === 0 ? (
                <div className="liquid-glass rounded-2xl p-8 text-center text-sm text-slate-500">
                  No open or upcoming class sessions for your section right now.
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {data.sessions.map((s) => (
                    <SixCharCodeInput
                      key={s.id}
                      session={s}
                      studentUsn={data.profile.usn}
                      onSubmitted={loadDashboard}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'simulator' && (
            <div className="space-y-5">
              <AttendanceSimulator subjects={data.subjectStats} />
              <AttendanceCalendar entries={data.calendarEntries} />
            </div>
          )}

          {activeTab === 'timetable' && (
            <div className="liquid-glass rounded-2xl p-5">
              <h3 className="text-base font-bold mb-4">Weekly Section Timetable</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {data.timetable.map((tt) => (
                  <div
                    key={tt.id}
                    className="rounded-xl p-4 bg-slate-900/5 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 flex items-center justify-between"
                  >
                    <div>
                      <span className="font-mono text-xs font-bold text-blue-500">
                        {DAYS[tt.dayOfWeek]} • {tt.startTime}–{tt.endTime}
                      </span>
                      <p className="text-sm font-bold text-slate-900 dark:text-white mt-1">
                        {tt.subject.code} — {tt.subject.name}
                      </p>
                      <p className="text-xs text-slate-500">{tt.faculty.user.fullName}</p>
                    </div>
                    <span className="font-mono text-xs px-2.5 py-1 rounded-lg bg-slate-900/10 dark:bg-white/10">
                      {tt.room}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'incidents' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="liquid-glass rounded-2xl p-5 space-y-3">
                <h3 className="text-base font-bold">Attendance Incident History</h3>
                {data.incidents.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    Clean record — zero incidents logged.
                  </p>
                ) : (
                  data.incidents.map((inc) => (
                    <div
                      key={inc.id}
                      className="rounded-xl p-4 bg-slate-900/5 dark:bg-white/5 border border-slate-200/60 dark:border-white/10 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-blue-500">
                          {inc.subject?.code}
                        </span>
                        <StatusChip status={inc.status} />
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-200">{inc.reason}</p>
                      <div className="flex items-center justify-between pt-1">
                        <span className="font-mono text-[11px] text-slate-500">
                          Escalation: {inc.escalationLevel}
                        </span>
                        {(!inc.appeals || inc.appeals.length === 0) && inc.status !== 'DISMISSED' && (
                          <button
                            type="button"
                            onClick={() => setAppealTarget(inc)}
                            className="neu-btn px-3 py-1.5 text-xs bg-blue-600 text-white"
                          >
                            Submit Appeal
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="liquid-glass rounded-2xl p-5 space-y-3">
                <h3 className="text-base font-bold">Transparent Appeal Timeline</h3>
                {data.appeals.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">No appeals submitted.</p>
                ) : (
                  data.appeals.map((ap) => (
                    <div
                      key={ap.id}
                      className="rounded-xl p-4 bg-slate-900/5 dark:bg-white/5 border border-slate-200/60 dark:border-white/10 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-blue-500">
                          {ap.incident?.subject?.code}
                        </span>
                        <StatusChip status={ap.status} />
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-200">“{ap.statement}”</p>
                      {ap.decisionNotes && (
                        <p className="text-[11px] text-emerald-500 font-semibold">
                          Decision Note: {ap.decisionNotes}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Submit Appeal Modal */}
      {appealTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleAppealSubmit}
            className="liquid-glass-elevated rounded-2xl p-6 max-w-md w-full space-y-4"
          >
            <h4 className="text-base font-bold">
              Submit Appeal — {appealTarget.subject?.code}
            </h4>
            <textarea
              required
              minLength={10}
              rows={3}
              value={appealStatement}
              onChange={(e) => setAppealStatement(e.target.value)}
              placeholder="Explain where you were seated and why verification failed..."
              className="neu-input w-full"
            />
            <input
              type="text"
              value={appealNote}
              onChange={(e) => setAppealNote(e.target.value)}
              placeholder="Optional supporting witness/evidence note..."
              className="neu-input w-full"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAppealTarget(null)}
                className="neu-btn px-4 py-2 text-xs bg-slate-500/15"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="neu-btn px-4 py-2 text-xs bg-blue-600 text-white flex items-center gap-1.5"
              >
                <Send className="h-3.5 w-3.5" /> Submit Appeal
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
