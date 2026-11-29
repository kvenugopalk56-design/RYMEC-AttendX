import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Radio,
  ShieldAlert,
  History,
  Plus,
  Play,
  Download,
  BookOpen,
  Users,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { apiRequest, ApiError, downloadCsv } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { AppShell, NavTab } from '../components/layout/AppShell';
import { ClayMetricCard } from '../components/ui/ClayMetricCard';
import { StatusChip } from '../components/ui/StatusChip';
import { LiveApprovalCenter } from '../components/faculty/LiveApprovalCenter';
import { IntegrityDisciplinaryMonitor } from '../components/monitoring/IntegrityDisciplinaryMonitor';
import { TerminalActivityFeed } from '../components/monitoring/TerminalActivityFeed';
import { ClassSessionItem } from '../types';

interface MetadataLite {
  subjects: Array<{ id: string; code: string; name: string }>;
  sections: Array<{ id: string; name: string; roomDefault?: string | null }>;
}

export function FacultyDashboard() {
  const { user, terminalLogs, pushToast } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [sessions, setSessions] = useState<ClassSessionItem[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [metadata, setMetadata] = useState<MetadataLite | null>(null);
  const [loading, setLoading] = useState(true);

  const [showNewSession, setShowNewSession] = useState(false);
  const [newSubjId, setNewSubjId] = useState('');
  const [newSecId, setNewSecId] = useState('');
  const [newRoom, setNewRoom] = useState('AB-304');
  const [newTopic, setNewTopic] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [sessList, meta] = await Promise.all([
        apiRequest<ClassSessionItem[]>('/api/sessions'),
        apiRequest<MetadataLite>('/api/admin/metadata'),
      ]);
      setSessions(sessList);
      setMetadata(meta);
      if (!newSubjId && meta.subjects[0]) setNewSubjId(meta.subjects[0].id);
      if (!newSecId && meta.sections[0]) setNewSecId(meta.sections[0].id);

      const preferred =
        sessList.find((s) => s.status === 'VERIFICATION_OPEN' || s.status === 'ACTIVE') ??
        sessList.find((s) => s.status === 'SCHEDULED') ??
        sessList[0];
      if (preferred && !selectedSessionId) {
        setSelectedSessionId(preferred.id);
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [selectedSessionId, newSubjId, newSecId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStartAndOpen = async (sessionId: string) => {
    try {
      await apiRequest(`/api/sessions/${sessionId}/start`, { method: 'POST' });
      setSelectedSessionId(sessionId);
      setActiveTab('approval');
      await loadData();
    } catch (err) {
      pushToast({
        title: 'Unable to start session',
        message: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await apiRequest<ClassSessionItem>('/api/sessions', {
        method: 'POST',
        body: JSON.stringify({
          subjectId: newSubjId,
          sectionId: newSecId,
          room: newRoom,
          topic: newTopic || undefined,
          openInFinalWindowNow: true,
        }),
      });
      setShowNewSession(false);
      setNewTopic('');
      setSelectedSessionId(created.id);
      setActiveTab('approval');
      await loadData();
      pushToast({
        title: 'Live Session Started',
        message: 'Ready to generate dynamic 6-char attendance code.',
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Creation Failed',
        message: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  const activeCount = sessions.filter(
    (s) => s.status === 'ACTIVE' || s.status === 'VERIFICATION_OPEN'
  ).length;
  const finalizedCount = sessions.filter((s) => s.status === 'FINALIZED').length;
  const alertsCount = sessions.reduce((acc, s) => acc + (s._count?.proxyAlerts ?? 0), 0);

  const tabs: NavTab[] = [
    { id: 'overview', label: 'Faculty Control', icon: LayoutDashboard },
    { id: 'approval', label: 'Live Approval Center', icon: Radio, badge: activeCount },
    { id: 'integrity', label: 'Integrity & Appeals', icon: ShieldAlert, badge: alertsCount },
    { id: 'history', label: 'Session History', icon: History },
  ];

  return (
    <AppShell tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab}>
      <div className="space-y-5">
        <div className="liquid-glass rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="font-mono text-xs font-bold text-blue-500">
              {user?.faculty?.employeeCode} • {user?.department?.code || 'CSE'}
            </span>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
              {user?.fullName} — Faculty Operations
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Generate 90s dynamic codes, verify physical presence, and finalize section attendance
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNewSession(true)}
            className="neu-btn px-4 py-2.5 bg-gradient-to-r from-blue-600 to-violet-600 text-white text-xs flex items-center gap-2 shadow-lg shadow-blue-500/25"
          >
            <Plus className="h-4 w-4" /> Start New Class Session
          </button>
        </div>

        {loading ? (
          <div className="liquid-glass rounded-2xl p-10 text-center text-sm text-slate-500">
            Loading faculty workspace...
          </div>
        ) : (
          <>
            {activeTab === 'overview' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  <ClayMetricCard
                    label="Assigned Sessions"
                    value={sessions.length}
                    icon={BookOpen}
                    accent="blue"
                  />
                  <ClayMetricCard
                    label="Live / Open Sessions"
                    value={activeCount}
                    icon={Users}
                    accent="emerald"
                  />
                  <ClayMetricCard
                    label="Finalized Classes"
                    value={finalizedCount}
                    icon={CheckCircle2}
                    accent="violet"
                  />
                  <ClayMetricCard
                    label="Integrity Alerts"
                    value={alertsCount}
                    icon={AlertTriangle}
                    accent="rose"
                  />
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-[1.2fr_0.8fr] gap-5">
                  <div className="liquid-glass rounded-2xl p-5 space-y-3">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Today&apos;s & Upcoming Sessions
                    </h3>
                    {sessions.slice(0, 6).map((s) => (
                      <div
                        key={s.id}
                        className="rounded-xl p-4 bg-slate-900/5 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-blue-500">
                              {s.subject.code}
                            </span>
                            <span className="font-mono text-xs text-slate-400">
                              {s.section.name} • {s.room}
                            </span>
                            <StatusChip status={s.status} />
                          </div>
                          <p className="text-sm font-bold text-slate-900 dark:text-white mt-1">
                            {s.subject.name}
                          </p>
                          {s.topic && <p className="text-xs text-slate-500">{s.topic}</p>}
                        </div>

                        <div className="flex items-center gap-2">
                          {s.status === 'SCHEDULED' ? (
                            <button
                              type="button"
                              onClick={() => handleStartAndOpen(s.id)}
                              className="neu-btn px-3.5 py-2 text-xs bg-emerald-600 text-white flex items-center gap-1.5"
                            >
                              <Play className="h-3.5 w-3.5" /> Start & Open Center
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedSessionId(s.id);
                                setActiveTab('approval');
                              }}
                              className="neu-btn px-3.5 py-2 text-xs bg-blue-600 text-white"
                            >
                              Open Approval Center
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  <TerminalActivityFeed logs={terminalLogs} />
                </div>
              </div>
            )}

            {activeTab === 'approval' && (
              <div className="space-y-4">
                <div className="liquid-glass rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Active Session Selector
                  </span>
                  <select
                    value={selectedSessionId || ''}
                    onChange={(e) => setSelectedSessionId(e.target.value)}
                    className="neu-input min-w-[280px]"
                  >
                    {sessions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.subject.code} ({s.section.name}) — {s.status} —{' '}
                        {new Date(s.sessionDate).toLocaleDateString()}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedSessionId ? (
                  <LiveApprovalCenter sessionId={selectedSessionId} onSessionUpdated={loadData} />
                ) : (
                  <div className="liquid-glass rounded-2xl p-8 text-center text-sm text-slate-500">
                    Start or select a class session to open the Live Approval Center.
                  </div>
                )}
              </div>
            )}

            {activeTab === 'integrity' && <IntegrityDisciplinaryMonitor />}

            {activeTab === 'history' && (
              <div className="liquid-glass rounded-2xl p-5">
                <h3 className="text-base font-bold mb-4">Previous & Finalized Class Sessions</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200/70 dark:border-white/10 text-[11px] uppercase text-slate-500">
                        <th className="py-3 px-2">Date</th>
                        <th className="py-3 px-2">Subject</th>
                        <th className="py-3 px-2">Section</th>
                        <th className="py-3 px-2">Topic</th>
                        <th className="py-3 px-2">Status</th>
                        <th className="py-3 px-2">Records</th>
                        <th className="py-3 px-2 text-right">Report</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
                      {sessions.map((s) => (
                        <tr key={s.id}>
                          <td className="py-3 px-2 font-mono text-xs">
                            {new Date(s.sessionDate).toLocaleDateString()}
                          </td>
                          <td className="py-3 px-2 font-mono text-xs font-bold text-blue-500">
                            {s.subject.code}
                          </td>
                          <td className="py-3 px-2 font-mono text-xs">{s.section.name}</td>
                          <td className="py-3 px-2 text-xs">{s.topic || 'Lecture'}</td>
                          <td className="py-3 px-2">
                            <StatusChip status={s.status} />
                          </td>
                          <td className="py-3 px-2 font-mono text-xs">{s._count?.records ?? 0}</td>
                          <td className="py-3 px-2 text-right space-x-2">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedSessionId(s.id);
                                setActiveTab('approval');
                              }}
                              className="text-xs text-blue-500 hover:underline"
                            >
                              Inspect
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                downloadCsv(
                                  `/api/sessions/${s.id}/export`,
                                  `rymec-${s.subject.code}-${s.id.slice(0, 6)}.csv`
                                )
                              }
                              className="inline-flex items-center gap-1 text-xs text-emerald-500 hover:underline"
                            >
                              <Download className="h-3.5 w-3.5" /> CSV
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Create New Live Session Modal */}
      {showNewSession && metadata && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateSession}
            className="liquid-glass-elevated rounded-2xl p-6 max-w-md w-full space-y-4"
          >
            <h4 className="text-base font-bold">Start New Class Session</h4>
            <div>
              <label className="text-xs font-semibold text-slate-500">Subject</label>
              <select
                value={newSubjId}
                onChange={(e) => setNewSubjId(e.target.value)}
                className="neu-input w-full mt-1"
              >
                {metadata.subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.code} — {sub.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500">Section</label>
              <select
                value={newSecId}
                onChange={(e) => setNewSecId(e.target.value)}
                className="neu-input w-full mt-1"
              >
                {metadata.sections.map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    {sec.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500">Classroom</label>
              <input
                type="text"
                required
                value={newRoom}
                onChange={(e) => setNewRoom(e.target.value)}
                className="neu-input w-full mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500">Lecture Topic</label>
              <input
                type="text"
                value={newTopic}
                onChange={(e) => setNewTopic(e.target.value)}
                placeholder="e.g. Gradient Descent & Regularization"
                className="neu-input w-full mt-1"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewSession(false)}
                className="neu-btn px-4 py-2 text-xs bg-slate-500/15"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="neu-btn px-4 py-2 text-xs bg-blue-600 text-white"
              >
                Launch Session
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
