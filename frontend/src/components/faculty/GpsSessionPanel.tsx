import React, { useCallback, useEffect, useState } from 'react';
import { MapPin, Lock, Download, Users, CheckCircle2, Clock } from 'lucide-react';
import { apiRequest, ApiError, downloadCsv } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { ClassSessionItem, RosterStudentRow } from '../../types';
import { StatusChip } from '../ui/StatusChip';

interface GpsCenterPayload {
  session: ClassSessionItem;
  roster: RosterStudentRow[];
}

export function GpsSessionPanel({
  sessionId,
  onSessionUpdated,
}: {
  sessionId: string;
  onSessionUpdated?: () => void;
}) {
  const { socket, pushToast } = useAuth();
  const [data, setData] = useState<GpsCenterPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [finalizing, setFinalizing] = useState(false);

  const loadCenter = useCallback(async () => {
    try {
      const res = await apiRequest<GpsCenterPayload>(
        `/api/sessions/${sessionId}/approval-center`
      );
      setData(res);
    } catch (err) {
      pushToast({
        title: 'Failed to load GPS Session',
        message: err instanceof ApiError ? err.message : 'Server error',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    setLoading(true);
    loadCenter();
  }, [sessionId, loadCenter]);

  useEffect(() => {
    if (socket) {
      socket.emit('join:session', sessionId);
      const refreshHandler = () => loadCenter();
      socket.on('session:student_reviewed', refreshHandler);
      socket.on('session:finalized', refreshHandler);
      return () => {
        socket.emit('leave:session', sessionId);
        socket.off('session:student_reviewed', refreshHandler);
        socket.off('session:finalized', refreshHandler);
      };
    }
    const poll = window.setInterval(() => {
      if (document.visibilityState === 'visible') loadCenter();
    }, 4000);
    return () => window.clearInterval(poll);
  }, [socket, sessionId, loadCenter]);

  const handleEndSession = async () => {
    setFinalizing(true);
    try {
      await apiRequest(`/api/sessions/${sessionId}/finalize`, {
        method: 'POST',
        body: JSON.stringify({ excusedStudentIds: [] }),
      });
      await loadCenter();
      onSessionUpdated?.();
      pushToast({
        title: 'GPS Attendance Ended',
        message: 'Session finalized and non-attendees marked ABSENT.',
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Unable to end session',
        message: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    } finally {
      setFinalizing(false);
    }
  };

  if (loading || !data) {
    return (
      <div className="liquid-glass rounded-2xl p-8 text-center text-sm text-slate-500">
        Loading GPS Attendance Monitor...
      </div>
    );
  }

  const { session, roster } = data;
  const isFinalized = session.status === 'FINALIZED';
  const presentStudents = roster.filter((r) => r.finalRecord?.status === 'PRESENT');

  return (
    <div className="space-y-5">
      <div className="liquid-glass rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold text-emerald-500">
              {session.subject.code}
            </span>
            <span className="font-mono text-xs px-2 py-0.5 rounded bg-blue-500/15 text-blue-600 dark:text-blue-300 border border-blue-500/25 font-semibold">
              {session.section.name}
            </span>
            <StatusChip status="GPS" />
            <StatusChip status={session.status} />
          </div>
          <h3 className="text-lg font-semibold text-[#111827] dark:text-[#eef0f5] mt-1">
            {session.subject.name}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-3 mt-0.5">
            <span className="flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-emerald-500" />
              Room {session.room} (Geofence: {session.gpsRadiusMeters ?? 30}m)
            </span>
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-blue-500" />
              Started {new Date(session.scheduledStart).toLocaleTimeString()}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                `/api/sessions/${session.id}/export`,
                `rymec-${session.subject.code}-${session.section.name}.csv`
              )
            }
            className="neu-btn px-3.5 py-2 text-xs bg-slate-900/5 dark:bg-white/10 border border-slate-200/60 dark:border-white/10 flex items-center gap-1.5"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          {!isFinalized && (
            <button
              type="button"
              onClick={handleEndSession}
              disabled={finalizing}
              className="neu-btn px-4 py-2 text-xs bg-rose-600 hover:bg-rose-500 text-white flex items-center gap-1.5 shadow-lg shadow-rose-500/20"
            >
              <Lock className="h-3.5 w-3.5" />
              {finalizing ? 'Ending...' : 'End Attendance'}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="clay-card p-4">
          <span className="text-xs text-[#6b7487] dark:text-[#7a8296] font-medium">Total enrolled</span>
          <p className="text-2xl font-medium font-mono tabular-nums mt-1">{roster.length}</p>
        </div>
        <div className="clay-card p-4">
          <span className="text-xs text-[#6b7487] dark:text-[#7a8296] font-medium">Auto-marked present</span>
          <p className="text-2xl font-medium font-mono tabular-nums text-[#16a34a] dark:text-[#4cc38a] mt-1">
            {presentStudents.length}
          </p>
        </div>
        <div className="clay-card p-4">
          <span className="text-xs text-[#6b7487] dark:text-[#7a8296] font-medium">Processing mode</span>
          <p className="text-sm font-medium text-[#16a34a] dark:text-[#4cc38a] mt-2 flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} /> Automatic (no approval needed)
          </p>
        </div>
      </div>

      <div className="liquid-glass rounded-2xl p-5">
        <h4 className="text-sm font-bold flex items-center gap-2 mb-3">
          <Users className="h-4 w-4 text-emerald-500" />
          Live GPS Attendance Activity ({presentStudents.length} / {roster.length})
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#111827]/10 dark:border-white/10 text-[#6b7487] dark:text-[#7a8296] text-xs">
                <th className="py-2.5 pr-3 font-medium">USN</th>
                <th className="py-2.5 px-3 font-medium">Student</th>
                <th className="py-2.5 px-3 font-medium">Current GPS location</th>
                <th className="py-2.5 px-3 font-medium text-right">Distance</th>
                <th className="py-2.5 px-3 font-medium">Timestamp</th>
                <th className="py-2.5 pl-3 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#111827]/5 dark:divide-white/5">
              {roster.map((row) => {
                const gpsDetails =
                  (row.finalRecord?.verificationMeta as Record<string, unknown> | null | undefined) ??
                  (row.latestGpsLog?.details as Record<string, unknown> | null | undefined) ??
                  null;
                const lat = typeof gpsDetails?.latitude === 'number' ? gpsDetails.latitude : null;
                const lng = typeof gpsDetails?.longitude === 'number' ? gpsDetails.longitude : null;
                const dist = typeof gpsDetails?.distanceMeters === 'number' ? gpsDetails.distanceMeters : null;
                const acc = typeof gpsDetails?.accuracyMeters === 'number' ? gpsDetails.accuracyMeters : null;
                const statusLabel =
                  row.finalRecord?.status ??
                  (row.latestGpsLog?.outcome === 'OUTSIDE_GEOFENCE'
                    ? 'OUTSIDE_GEOFENCE'
                    : row.latestGpsLog?.outcome === 'POOR_ACCURACY'
                      ? 'POOR_ACCURACY'
                      : 'AWAITING_GPS');

                return (
                  <tr key={row.studentId}>
                    <td className="py-2.5 pr-3 font-mono font-medium text-[#2563EB] dark:text-[#3B82F6]">
                      {row.usn}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-[#111827] dark:text-[#eef0f5]">
                      {row.fullName}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-[#4b5565] dark:text-[#a3a9b8] tabular-nums">
                      {lat !== null && lng !== null ? (
                        <span>
                          {lat.toFixed(5)}, {lng.toFixed(5)}
                          {acc !== null && ` (±${Math.round(acc)}m)`}
                        </span>
                      ) : (
                        <span className="text-[#6b7487]">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-right tabular-nums">
                      {dist !== null ? (
                        <span
                          className={
                            dist <= (session.gpsRadiusMeters ?? 30)
                              ? 'text-[#16a34a] dark:text-[#4cc38a] font-medium'
                              : 'text-[#dc2626] dark:text-[#e5484d] font-medium'
                          }
                        >
                          {dist}m
                        </span>
                      ) : (
                        <span className="text-[#6b7487]">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-[#6b7487] tabular-nums">
                      {row.finalRecord
                        ? new Date(row.finalRecord.markedAt).toLocaleTimeString()
                        : row.latestGpsLog
                          ? new Date(row.latestGpsLog.createdAt).toLocaleTimeString()
                          : '—'}
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      <StatusChip status={statusLabel} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
