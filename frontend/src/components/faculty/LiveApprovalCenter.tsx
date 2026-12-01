import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Search,
  AlertTriangle,
  Download,
  Lock,
  ScanBarcode,
  ShieldCheck,
  Smartphone,
  Wifi,
} from 'lucide-react';
import { apiRequest, ApiError, downloadCsv } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { ClassSessionItem, ProxyAlertItem, RosterStudentRow } from '../../types';
import { StatusChip } from '../ui/StatusChip';
import { DynamicCodePanel } from '../attendance/DynamicCodePanel';

interface ApprovalCenterPayload {
  session: ClassSessionItem;
  stats: {
    totalEnrolled: number;
    submitted: number;
    awaitingApproval: number;
    approved: number;
    rejected: number;
    neverSubmitted: number;
    priorConfirmedIncidents: number;
    openAlerts: number;
  };
  roster: RosterStudentRow[];
  proxyAlerts: ProxyAlertItem[];
}

export function LiveApprovalCenter({
  sessionId,
  onSessionUpdated,
}: {
  sessionId: string;
  onSessionUpdated?: () => void;
}) {
  const { socket, pushToast } = useAuth();
  const [data, setData] = useState<ApprovalCenterPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeCode, setActiveCode] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Modals
  const [rejectTarget, setRejectTarget] = useState<{
    mode: 'SINGLE' | 'BULK';
    studentId?: string;
    studentName?: string;
  } | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [flagSuspectedProxy, setFlagSuspectedProxy] = useState(false);
  const [confirmBulkApprove, setConfirmBulkApprove] = useState(false);
  const [confirmFinalize, setConfirmFinalize] = useState(false);
  const [barcodeInput, setBarcodeInput] = useState('');
  const [inspectRow, setInspectRow] = useState<RosterStudentRow | null>(null);

  const loadCenter = useCallback(async () => {
    try {
      const res = await apiRequest<ApprovalCenterPayload>(
        `/api/sessions/${sessionId}/approval-center`
      );
      setData(res);
      if (res.session.activeCodeMeta) {
        setExpiresAt(res.session.activeCodeMeta.expiresAt);
      } else {
        setExpiresAt(null);
        setActiveCode(null);
      }
    } catch (err) {
      pushToast({
        title: 'Failed to load Approval Center',
        message: err instanceof ApiError ? err.message : 'Server error',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    setActiveCode(null);
    setExpiresAt(null);
    setSelectedIds([]);
    setLoading(true);
    loadCenter();
  }, [sessionId, loadCenter]);

  useEffect(() => {
    const onFocus = () => loadCenter();
    window.addEventListener('focus', onFocus);

    if (socket) {
      socket.emit('join:session', sessionId);
      const refreshHandler = () => {
        loadCenter();
      };
      socket.on('session:submission_new', refreshHandler);
      socket.on('session:student_reviewed', refreshHandler);
      socket.on('session:finalized', refreshHandler);
      socket.on('session:entry_logged', refreshHandler);
      socket.on('alert:proxy_created', refreshHandler);
      return () => {
        window.removeEventListener('focus', onFocus);
        socket.emit('leave:session', sessionId);
        socket.off('session:submission_new', refreshHandler);
        socket.off('session:student_reviewed', refreshHandler);
        socket.off('session:finalized', refreshHandler);
        socket.off('session:entry_logged', refreshHandler);
        socket.off('alert:proxy_created', refreshHandler);
      };
    }

    // Serverless cloud fallback: poll every 4s while session is active
    const poll = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadCenter();
      }
    }, 4000);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.clearInterval(poll);
    };
  }, [socket, sessionId, loadCenter]);

  const handleGenerateCode = async () => {
    setGenerating(true);
    try {
      const res = await apiRequest<{
        code: string;
        expiresAt: string;
      }>(`/api/sessions/${sessionId}/generate-code`, {
        method: 'POST',
        body: JSON.stringify({ overrideFinalWindow: true }),
      });
      setActiveCode(res.code);
      setExpiresAt(res.expiresAt);
      await loadCenter();
      onSessionUpdated?.();
      pushToast({
        title: 'Dynamic Code Active',
        message: `Share code ${res.code} with students (valid for 90 seconds).`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Code Generation Failed',
        message: err instanceof ApiError ? err.message : 'Unable to generate code',
        variant: 'error',
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleSingleApprove = async (studentId: string) => {
    try {
      await apiRequest(`/api/sessions/${sessionId}/review`, {
        method: 'POST',
        body: JSON.stringify({ studentId, decision: 'APPROVE' }),
      });
      await loadCenter();
      onSessionUpdated?.();
      pushToast({ title: 'Approved', message: 'Student marked PRESENT.', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Approval Failed',
        message: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  const handleSubmitReject = async () => {
    if (!rejectTarget || rejectReason.trim().length < 3) return;
    try {
      if (rejectTarget.mode === 'SINGLE' && rejectTarget.studentId) {
        await apiRequest(`/api/sessions/${sessionId}/review`, {
          method: 'POST',
          body: JSON.stringify({
            studentId: rejectTarget.studentId,
            decision: 'REJECT',
            reason: rejectReason.trim(),
            flagSuspectedProxy,
          }),
        });
      } else if (rejectTarget.mode === 'BULK') {
        await apiRequest(`/api/sessions/${sessionId}/bulk-review`, {
          method: 'POST',
          body: JSON.stringify({
            studentIds: selectedIds,
            decision: 'REJECT',
            reason: rejectReason.trim(),
          }),
        });
        setSelectedIds([]);
      }
      setRejectTarget(null);
      setRejectReason('');
      setFlagSuspectedProxy(false);
      await loadCenter();
      onSessionUpdated?.();
      pushToast({ title: 'Rejected', message: 'Rejection & incident record saved.', variant: 'warning' });
    } catch (err) {
      pushToast({
        title: 'Rejection Failed',
        message: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  const handleBulkApprove = async () => {
    try {
      await apiRequest(`/api/sessions/${sessionId}/bulk-review`, {
        method: 'POST',
        body: JSON.stringify({ studentIds: selectedIds, decision: 'APPROVE' }),
      });
      setSelectedIds([]);
      setConfirmBulkApprove(false);
      await loadCenter();
      onSessionUpdated?.();
      pushToast({ title: 'Bulk Approved', message: 'Selected students marked PRESENT.', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Bulk Approval Failed',
        message: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  const handleFinalize = async () => {
    try {
      await apiRequest(`/api/sessions/${sessionId}/finalize`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      setConfirmFinalize(false);
      await loadCenter();
      onSessionUpdated?.();
      pushToast({
        title: 'Session Finalized',
        message: 'Remaining non-submitters marked ABSENT.',
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Cannot Finalize Yet',
        message: err instanceof ApiError ? err.message : 'Resolve pending requests first.',
        variant: 'error',
      });
    }
  };

  const handleBarcodeScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!barcodeInput.trim()) return;
    try {
      const val = barcodeInput.trim().toUpperCase();
      await apiRequest(`/api/sessions/${sessionId}/entry-scan`, {
        method: 'POST',
        body: JSON.stringify({
          usn: val.startsWith('RYMEC-ID-') ? undefined : val,
          barcodeToken: val.startsWith('RYMEC-ID-') ? val : undefined,
          method: 'BARCODE_SCAN',
          wifiSsid: 'RYMEC-CAMPUS-5G',
        }),
      });
      setBarcodeInput('');
      await loadCenter();
      pushToast({ title: 'ID Barcode Logged', message: `Recorded entry scan for ${val}`, variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Scan Error',
        message: err instanceof ApiError ? err.message : 'Student not found',
        variant: 'error',
      });
    }
  };

  if (loading || !data) {
    return (
      <div className="liquid-glass rounded-2xl p-8 text-center text-sm text-slate-500">
        Loading Live Attendance Approval Center...
      </div>
    );
  }

  const { session, stats, roster, proxyAlerts } = data;
  const filteredRoster = roster.filter((r) => {
    const matchesSearch =
      r.usn.toLowerCase().includes(search.toLowerCase()) ||
      r.fullName.toLowerCase().includes(search.toLowerCase());
    if (!matchesSearch) return false;
    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'PRIOR_INCIDENTS') return r.priorConfirmedIncidents > 0;
    return r.displayStatus === statusFilter;
  });

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const selectAllPending = () => {
    const pendingIds = roster.filter((r) => r.displayStatus === 'PENDING').map((r) => r.studentId);
    setSelectedIds(pendingIds);
  };

  return (
    <div className="space-y-5">
      <DynamicCodePanel
        session={session}
        activeCode={activeCode}
        expiresAt={expiresAt}
        liveSubmissionsCount={stats.submitted}
        generating={generating}
        onGenerate={handleGenerateCode}
      />

      {/* Skeuomorphic Classroom ID Barcode Scanner + Stats Summary */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-4">
        <div className="liquid-glass rounded-2xl p-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {[
            { label: 'Enrolled', val: stats.totalEnrolled, color: 'text-slate-900 dark:text-white' },
            { label: 'Submitted', val: stats.submitted, color: 'text-blue-500' },
            { label: 'Awaiting', val: stats.awaitingApproval, color: 'text-amber-500' },
            { label: 'Approved', val: stats.approved, color: 'text-emerald-500' },
            { label: 'Rejected', val: stats.rejected, color: 'text-rose-500' },
            { label: 'No Submit', val: stats.neverSubmitted, color: 'text-slate-400' },
            { label: 'Prior Inc.', val: stats.priorConfirmedIncidents, color: 'text-orange-500' },
          ].map((m) => (
            <div
              key={m.label}
              className="rounded-xl p-3 bg-slate-900/5 dark:bg-white/5 border border-slate-200/60 dark:border-white/10 text-center"
            >
              <p className="text-[10px] uppercase tracking-wider text-slate-500">{m.label}</p>
              <p className={`font-mono text-2xl font-extrabold mt-0.5 ${m.color}`}>{m.val}</p>
            </div>
          ))}
        </div>

        {/* Physical-device-inspired Barcode Entry Check-In Panel */}
        <form
          onSubmit={handleBarcodeScan}
          className="rounded-2xl bg-gradient-to-br from-slate-900 to-slate-950 text-white p-4 border border-slate-700 shadow-lg flex flex-col justify-between"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-cyan-400">
              <ScanBarcode className="h-4 w-4" /> ID Barcode Entry Scanner
            </span>
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={barcodeInput}
              onChange={(e) => setBarcodeInput(e.target.value)}
              placeholder="Scan USN e.g. 3VC24CS001"
              className="flex-1 rounded-xl bg-black/60 border border-slate-700 px-3 py-2 font-mono text-xs text-emerald-300 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              className="neu-btn px-3 py-2 bg-cyan-600 hover:bg-cyan-500 text-white text-xs"
            >
              Log Scan
            </button>
          </div>
        </form>
      </div>

      {/* Active Session Proxy Alerts Banner */}
      {proxyAlerts.length > 0 && (
        <div className="rounded-2xl p-4 bg-rose-500/10 border border-rose-500/30 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-rose-500 shrink-0 mt-0.5" />
          <div className="text-xs">
            <p className="font-bold text-rose-600 dark:text-rose-300">
              {proxyAlerts.length} Integrity Alert(s) Detected in This Session
            </p>
            <p className="text-slate-600 dark:text-slate-300 mt-0.5">
              {proxyAlerts[0].title}: {proxyAlerts[0].explanation}
            </p>
          </div>
        </div>
      )}

      {/* Complete Enrolled Student List Table */}
      <div className="liquid-glass rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search USN or student..."
                className="neu-input pl-9 w-56"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="neu-input"
            >
              <option value="ALL">All Students ({roster.length})</option>
              <option value="PENDING">Awaiting Approval ({stats.awaitingApproval})</option>
              <option value="APPROVED">Approved ({stats.approved})</option>
              <option value="REJECTED">Rejected ({stats.rejected})</option>
              <option value="NOT_SUBMITTED">Never Submitted ({stats.neverSubmitted})</option>
              <option value="PRIOR_INCIDENTS">Prior Incidents ({stats.priorConfirmedIncidents})</option>
            </select>

            <button
              type="button"
              onClick={selectAllPending}
              className="neu-btn px-3 py-2 text-xs bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30"
            >
              Select All Pending
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedIds.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => setConfirmBulkApprove(true)}
                  className="neu-btn px-3.5 py-2 text-xs bg-emerald-600 hover:bg-emerald-500 text-white"
                >
                  Bulk Approve ({selectedIds.length})
                </button>
                <button
                  type="button"
                  onClick={() => setRejectTarget({ mode: 'BULK' })}
                  className="neu-btn px-3.5 py-2 text-xs bg-rose-600 hover:bg-rose-500 text-white"
                >
                  Bulk Reject ({selectedIds.length})
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() =>
                downloadCsv(
                  `/api/sessions/${sessionId}/export`,
                  `rymec-attendx-${session.subject.code}.csv`
                )
              }
              className="neu-btn px-3 py-2 text-xs bg-slate-900/5 dark:bg-white/10 border border-slate-200 dark:border-white/15 flex items-center gap-1.5"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>

            <button
              type="button"
              disabled={session.status === 'FINALIZED'}
              onClick={() => setConfirmFinalize(true)}
              className="neu-btn px-4 py-2 text-xs bg-gradient-to-r from-violet-600 to-indigo-600 text-white flex items-center gap-1.5 shadow-lg"
            >
              <Lock className="h-3.5 w-3.5" />
              {session.status === 'FINALIZED' ? 'Finalized' : 'Finalize Attendance'}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 dark:border-white/10 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-3 px-2 w-8"></th>
                <th className="py-3 px-2">USN</th>
                <th className="py-3 px-2">Student</th>
                <th className="py-3 px-2">Submitted</th>
                <th className="py-3 px-2">Verification Signals</th>
                <th className="py-3 px-2">History</th>
                <th className="py-3 px-2">Status</th>
                <th className="py-3 px-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-white/5 text-sm">
              {filteredRoster.map((row) => (
                <tr
                  key={row.studentId}
                  className="hover:bg-slate-900/[0.02] dark:hover:bg-white/[0.03] transition-colors"
                >
                  <td className="py-3 px-2">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(row.studentId)}
                      onChange={() => toggleSelect(row.studentId)}
                      className="rounded accent-blue-600"
                    />
                  </td>
                  <td className="py-3 px-2 font-mono text-xs font-bold text-slate-900 dark:text-white">
                    {row.usn}
                  </td>
                  <td className="py-3 px-2">
                    <button
                      type="button"
                      onClick={() => setInspectRow(row)}
                      className="text-left hover:underline font-semibold text-slate-900 dark:text-white"
                    >
                      {row.fullName}
                    </button>
                  </td>
                  <td className="py-3 px-2 font-mono text-xs text-slate-500 dark:text-slate-400">
                    {row.submission
                      ? new Date(row.submission.submittedAt).toLocaleTimeString()
                      : '—'}
                  </td>
                  <td className="py-3 px-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {row.submission ? (
                        <>
                          <span
                            title="Device Fingerprint Verification"
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono ${
                              row.submission.deviceVerified
                                ? 'bg-emerald-500/15 text-emerald-500'
                                : 'bg-rose-500/15 text-rose-500'
                            }`}
                          >
                            <Smartphone className="h-3 w-3" />
                            {row.submission.deviceVerified ? 'DEV OK' : 'UNREG DEV'}
                          </span>
                          <span
                            title="Campus Network Check"
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono ${
                              row.submission.networkVerified
                                ? 'bg-cyan-500/15 text-cyan-500'
                                : 'bg-amber-500/15 text-amber-500'
                            }`}
                          >
                            <Wifi className="h-3 w-3" />
                            {row.submission.networkVerified ? 'CAMPUS' : 'EXT NET'}
                          </span>
                          {row.submission.riskScore >= 0.35 && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30">
                              RISK {(row.submission.riskScore * 100).toFixed(0)}%
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-xs text-slate-400">
                          {row.entryLogs.length > 0 ? 'Barcode Logged Only' : 'No signals'}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-2">
                    {row.priorConfirmedIncidents > 0 ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-orange-500/15 text-orange-500 border border-orange-500/30 text-[11px] font-bold">
                        <AlertTriangle className="h-3 w-3" />
                        {row.priorConfirmedIncidents} Prior
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] text-emerald-500">
                        <ShieldCheck className="h-3.5 w-3.5" /> Clean
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-2">
                    <StatusChip status={row.displayStatus} />
                  </td>
                  <td className="py-3 px-2 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSingleApprove(row.studentId)}
                        title="Approve physical presence (PRESENT)"
                        className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRejectTarget({
                            mode: 'SINGLE',
                            studentId: row.studentId,
                            studentName: `${row.usn} (${row.fullName})`,
                          })
                        }
                        title="Reject request & log reason"
                        className="p-1.5 rounded-lg bg-rose-500/15 text-rose-500 hover:bg-rose-500/25"
                      >
                        <XCircle className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Rejection Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="liquid-glass-elevated rounded-2xl p-6 max-w-md w-full space-y-4">
            <h4 className="text-base font-bold text-slate-900 dark:text-white">
              {rejectTarget.mode === 'BULK'
                ? `Reject ${selectedIds.length} Selected Students`
                : `Reject Attendance: ${rejectTarget.studentName}`}
            </h4>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Enter verification failure reason (e.g. Absent during headcount)..."
              className="neu-input w-full"
            />
            {rejectTarget.mode === 'SINGLE' && (
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={flagSuspectedProxy}
                  onChange={(e) => setFlagSuspectedProxy(e.target.checked)}
                />
                Flag as Suspected Proxy Incident in Integrity Monitor
              </label>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="neu-btn px-4 py-2 text-xs bg-slate-500/15"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={rejectReason.trim().length < 3}
                onClick={handleSubmitReject}
                className="neu-btn px-4 py-2 text-xs bg-rose-600 text-white"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Approve Confirmation Modal */}
      {confirmBulkApprove && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="liquid-glass-elevated rounded-2xl p-6 max-w-md w-full space-y-4">
            <h4 className="text-base font-bold">Confirm Bulk Approval</h4>
            <p className="text-xs text-slate-500 dark:text-slate-300">
              Approve physical classroom presence for <strong>{selectedIds.length}</strong> selected
              student(s) and mark them PRESENT?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmBulkApprove(false)}
                className="neu-btn px-4 py-2 text-xs bg-slate-500/15"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleBulkApprove}
                className="neu-btn px-4 py-2 text-xs bg-emerald-600 text-white"
              >
                Approve All Selected
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Finalize Attendance Confirmation Modal */}
      {confirmFinalize && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="liquid-glass-elevated rounded-2xl p-6 max-w-md w-full space-y-4">
            <h4 className="text-base font-bold">Finalize Class Session?</h4>
            <p className="text-xs text-slate-500 dark:text-slate-300">
              All <strong>{stats.neverSubmitted}</strong> students who did not submit a code will be
              officially marked <strong>ABSENT</strong> and the dynamic code window will close.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmFinalize(false)}
                className="neu-btn px-4 py-2 text-xs bg-slate-500/15"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleFinalize}
                className="neu-btn px-4 py-2 text-xs bg-violet-600 text-white"
              >
                Finalize Session
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Student Verification Detail Drawer Modal */}
      {inspectRow && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="liquid-glass-elevated rounded-2xl p-6 max-w-lg w-full space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-mono text-xs text-blue-500">{inspectRow.usn}</p>
                <h4 className="text-lg font-bold">{inspectRow.fullName}</h4>
              </div>
              <StatusChip status={inspectRow.displayStatus} />
            </div>
            <div className="rounded-xl p-4 bg-slate-950/80 text-slate-200 font-mono text-xs space-y-1.5">
              <p>Registered Devices: {inspectRow.registeredDevicesCount}</p>
              <p>Entry Logs: {inspectRow.entryLogs.length}</p>
              <p>Prior Confirmed Incidents (Subject): {inspectRow.priorConfirmedIncidents}</p>
              {inspectRow.submission && (
                <>
                  <p>IP / Subnet: {inspectRow.submission.ipAddress} ({inspectRow.submission.subnetPrefix})</p>
                  <p>Risk Score: {(inspectRow.submission.riskScore * 100).toFixed(0)}%</p>
                  <p>
                    Reasons:{' '}
                    {inspectRow.submission.riskReasons?.length
                      ? inspectRow.submission.riskReasons.join('; ')
                      : 'None'}
                  </p>
                </>
              )}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setInspectRow(null)}
                className="neu-btn px-4 py-2 text-xs bg-blue-600 text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
