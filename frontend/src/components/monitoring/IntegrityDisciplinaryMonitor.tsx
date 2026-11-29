import React, { useCallback, useEffect, useState } from 'react';
import { ShieldAlert, Gavel, MessageSquare, CheckCircle2, AlertTriangle } from 'lucide-react';
import { apiRequest, ApiError } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { AppealItem, IncidentItem, ProxyAlertItem } from '../../types';
import { StatusChip } from '../ui/StatusChip';

export function IntegrityDisciplinaryMonitor() {
  const { pushToast } = useAuth();
  const [subTab, setSubTab] = useState<'ALERTS' | 'INCIDENTS' | 'APPEALS'>('ALERTS');
  const [alerts, setAlerts] = useState<ProxyAlertItem[]>([]);
  const [incidents, setIncidents] = useState<IncidentItem[]>([]);
  const [appeals, setAppeals] = useState<AppealItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [a, inc, app] = await Promise.all([
        apiRequest<ProxyAlertItem[]>('/api/integrity/alerts'),
        apiRequest<IncidentItem[]>('/api/integrity/incidents'),
        apiRequest<AppealItem[]>('/api/integrity/appeals'),
      ]);
      setAlerts(a);
      setIncidents(inc);
      setAppeals(app);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleResolveAlert = async (id: string) => {
    try {
      await apiRequest(`/api/integrity/alerts/${id}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ resolutionNotes: 'Reviewed and verified by faculty/administrator' }),
      });
      await loadAll();
      pushToast({ title: 'Alert Resolved', message: 'Proxy alert marked resolved.', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Error',
        message: err instanceof ApiError ? err.message : 'Failed to resolve',
        variant: 'error',
      });
    }
  };

  const handleIncidentStatus = async (
    id: string,
    status: 'SUSPECTED_PROXY' | 'CONFIRMED_PROXY' | 'DISMISSED'
  ) => {
    try {
      await apiRequest(`/api/integrity/incidents/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          notes: `Updated to ${status} via Integrity Monitor`,
        }),
      });
      await loadAll();
      pushToast({
        title: 'Incident Updated',
        message: `Status changed to ${status.replace(/_/g, ' ')}.`,
        variant: status === 'CONFIRMED_PROXY' ? 'warning' : 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Error',
        message: err instanceof ApiError ? err.message : 'Update failed',
        variant: 'error',
      });
    }
  };

  const handleDecideAppeal = async (id: string, status: 'APPROVED' | 'DENIED') => {
    try {
      await apiRequest(`/api/integrity/appeals/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          decisionNotes:
            status === 'APPROVED'
              ? 'Physical presence corroborated; attendance restored.'
              : 'Insufficient corroborating evidence.',
          markPresentOnApproval: true,
        }),
      });
      await loadAll();
      pushToast({
        title: `Appeal ${status}`,
        message: status === 'APPROVED' ? 'Student marked PRESENT.' : 'Appeal denied.',
        variant: status === 'APPROVED' ? 'success' : 'warning',
      });
    } catch (err) {
      pushToast({
        title: 'Decision Failed',
        message: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="liquid-glass rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-violet-500" />
            Attendance Integrity & Disciplinary Monitor
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Explainable proxy alerts, subject-wise progressive escalation, and transparent student appeals
          </p>
        </div>

        <div className="flex items-center gap-2">
          {[
            { id: 'ALERTS', label: `Proxy Alerts (${alerts.filter((a) => !a.isResolved).length})` },
            { id: 'INCIDENTS', label: `Incidents (${incidents.length})` },
            { id: 'APPEALS', label: `Appeals (${appeals.filter((a) => a.status === 'PENDING').length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as 'ALERTS' | 'INCIDENTS' | 'APPEALS')}
              className={`neu-btn px-3.5 py-2 text-xs ${
                subTab === t.id
                  ? 'bg-gradient-to-r from-blue-600 to-violet-600 text-white'
                  : 'bg-slate-900/5 dark:bg-white/5 text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="liquid-glass rounded-2xl p-8 text-center text-xs text-slate-500">
          Loading integrity telemetry...
        </div>
      ) : subTab === 'ALERTS' ? (
        <div className="space-y-3">
          {alerts.length === 0 ? (
            <div className="liquid-glass rounded-2xl p-8 text-center text-xs text-slate-500">
              No proxy alerts logged.
            </div>
          ) : (
            alerts.map((a) => (
              <div key={a.id} className="liquid-glass rounded-2xl p-4 flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-blue-500">
                      {a.student?.usn}
                    </span>
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {a.title}
                    </span>
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-violet-500/15 text-violet-400">
                      {a.mlSource} • {(a.confidenceScore * 100).toFixed(0)}%
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{a.explanation}</p>
                  <p className="font-mono text-[11px] text-slate-500">
                    {a.session?.subject.code} ({a.session?.section.name}) •{' '}
                    {new Date(a.createdAt).toLocaleString()}
                  </p>
                </div>

                <div>
                  {a.isResolved ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-500">
                      <CheckCircle2 className="h-4 w-4" /> Resolved
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleResolveAlert(a.id)}
                      className="neu-btn px-3.5 py-2 text-xs bg-emerald-600 text-white"
                    >
                      Mark Reviewed
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      ) : subTab === 'INCIDENTS' ? (
        <div className="space-y-3">
          {incidents.length === 0 ? (
            <div className="liquid-glass rounded-2xl p-8 text-center text-xs text-slate-500">
              No attendance incidents recorded.
            </div>
          ) : (
            incidents.map((inc) => (
              <div key={inc.id} className="liquid-glass rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-blue-500">
                        {inc.student?.usn}
                      </span>
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {inc.student?.user.fullName}
                      </span>
                      <StatusChip status={inc.status} />
                      {inc.escalationLevel !== 'NONE' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-500 text-[10px] font-mono font-bold border border-rose-500/30">
                          <AlertTriangle className="h-3 w-3" /> {inc.escalationLevel}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                      <strong>{inc.subject?.code}:</strong> {inc.reason}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleIncidentStatus(inc.id, 'SUSPECTED_PROXY')}
                      className="neu-btn px-3 py-1.5 text-xs bg-amber-500/15 text-amber-500 border border-amber-500/30"
                    >
                      Suspected Proxy
                    </button>
                    <button
                      type="button"
                      onClick={() => handleIncidentStatus(inc.id, 'CONFIRMED_PROXY')}
                      className="neu-btn px-3 py-1.5 text-xs bg-rose-600 text-white"
                    >
                      Confirm Proxy
                    </button>
                    <button
                      type="button"
                      onClick={() => handleIncidentStatus(inc.id, 'DISMISSED')}
                      className="neu-btn px-3 py-1.5 text-xs bg-slate-500/15 text-slate-400"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {appeals.length === 0 ? (
            <div className="liquid-glass rounded-2xl p-8 text-center text-xs text-slate-500">
              No student appeals submitted yet.
            </div>
          ) : (
            appeals.map((ap) => (
              <div key={ap.id} className="liquid-glass rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <MessageSquare className="h-4 w-4 text-cyan-500" />
                      <span className="font-mono text-xs font-bold text-blue-500">
                        {ap.student?.usn}
                      </span>
                      <span className="text-sm font-bold">{ap.student?.user.fullName}</span>
                      <StatusChip status={ap.status} />
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Subject: {ap.incident?.subject?.code} — {ap.incident?.subject?.name}
                    </p>
                    <p className="text-xs text-slate-700 dark:text-slate-200 mt-2 bg-slate-900/5 dark:bg-white/5 p-3 rounded-xl">
                      “{ap.statement}”
                    </p>
                    {ap.supportingNote && (
                      <p className="text-[11px] text-slate-500 mt-1">Note: {ap.supportingNote}</p>
                    )}
                  </div>

                  {ap.status === 'PENDING' && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleDecideAppeal(ap.id, 'APPROVED')}
                        className="neu-btn px-3.5 py-2 text-xs bg-emerald-600 text-white flex items-center gap-1"
                      >
                        <Gavel className="h-3.5 w-3.5" /> Approve & Restore
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDecideAppeal(ap.id, 'DENIED')}
                        className="neu-btn px-3.5 py-2 text-xs bg-rose-600 text-white"
                      >
                        Deny
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
