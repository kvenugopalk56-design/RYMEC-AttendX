import React, { useEffect, useState } from 'react';
import {
  MapPin,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Navigation,
  ShieldCheck,
  Clock,
} from 'lucide-react';
import { apiRequest, ApiError } from '../../lib/api';
import { StatusChip } from '../ui/StatusChip';

export interface GpsSessionInfo {
  id: string;
  subject: { id: string; code: string; name: string };
  section: { name: string };
  classroom?: { id: string; name: string; building: string; radiusMeters: number } | null;
  facultyName: string;
  room: string;
  topic?: string | null;
  status: string;
  attendanceMethod?: string;
  gpsRadiusMeters?: number | null;
  maxGpsAccuracyMeters?: number | null;
  scheduledEnd?: string;
  myRecord?: {
    id: string;
    status: string;
    method: string;
    markedAt: string;
    remarks?: string | null;
  } | null;
}

interface GpsSuccessReceipt {
  studentName: string;
  usn: string;
  subjectCode: string;
  subjectName: string;
  date: string;
  time: string;
  method: string;
  status: string;
  latitude?: number;
  longitude?: number;
  distanceMeters?: number;
  accuracyMeters?: number;
}

export function GpsAttendanceCard({
  session,
  studentName,
  studentUsn,
  hasActiveBarcodeSession,
  onMarked,
}: {
  session: GpsSessionInfo;
  studentName: string;
  studentUsn: string;
  hasActiveBarcodeSession?: boolean;
  onMarked?: () => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [permissionState, setPermissionState] = useState<'granted' | 'denied' | 'prompt' | 'unavailable'>('prompt');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [lastCoords, setLastCoords] = useState<{
    latitude: number;
    longitude: number;
    accuracy: number;
    distanceMeters?: number;
    allowedRadiusMeters?: number;
  } | null>(null);
  const [receipt, setReceipt] = useState<GpsSuccessReceipt | null>(null);

  useEffect(() => {
    if (!('geolocation' in navigator)) {
      setPermissionState('unavailable');
      return;
    }
    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions
        .query({ name: 'geolocation' as PermissionName })
        .then((res) => {
          setPermissionState(res.state as 'granted' | 'denied' | 'prompt');
          res.onchange = () => {
            setPermissionState(res.state as 'granted' | 'denied' | 'prompt');
          };
        })
        .catch(() => {
          // Permissions API not supported in some browsers
        });
    }
  }, []);

  const alreadyMarked =
    receipt !== null ||
    (session.myRecord && session.myRecord.status === 'PRESENT');

  const handleMarkAttendance = () => {
    setErrorMsg(null);
    setErrorCode(null);

    if (!('geolocation' in navigator)) {
      setPermissionState('unavailable');
      setErrorCode('GPS_UNAVAILABLE');
      setErrorMsg(
        hasActiveBarcodeSession
          ? 'GPS is unavailable on this device/browser. Please use the active faculty Barcode Attendance session instead.'
          : 'GPS is unavailable on this device/browser.'
      );
      return;
    }

    setSubmitting(true);
    const submitPosition = async (position: GeolocationPosition) => {
      setLastCoords({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: Math.round(position.coords.accuracy),
      });
      try {
        const res = await apiRequest<GpsSuccessReceipt>(
          `/api/sessions/${session.id}/gps-attendance`,
          {
            method: 'POST',
            body: JSON.stringify({
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              accuracy: position.coords.accuracy,
              timestamp: position.timestamp,
            }),
          }
        );
        setReceipt(res);
        setPermissionState('granted');
        onMarked?.();
      } catch (err) {
        if (err instanceof ApiError) {
          setErrorCode(err.code);
          setErrorMsg(err.message);
          if (err.details) {
            setLastCoords({
              latitude: Number(err.details.latitude ?? position.coords.latitude),
              longitude: Number(err.details.longitude ?? position.coords.longitude),
              accuracy: Math.round(Number(err.details.accuracyMeters ?? position.coords.accuracy)),
              distanceMeters:
                err.details.distanceMeters !== undefined
                  ? Number(err.details.distanceMeters)
                  : undefined,
              allowedRadiusMeters:
                err.details.allowedRadiusMeters !== undefined
                  ? Number(err.details.allowedRadiusMeters)
                  : undefined,
            });
          }
        } else {
          setErrorCode('NETWORK_ERROR');
          setErrorMsg('Network error while verifying location. Please check your connection and try again.');
        }
      } finally {
        setSubmitting(false);
      }
    };

    const handleGeoFailure = (geoErr: GeolocationPositionError) => {
      setSubmitting(false);
      if (geoErr.code === geoErr.PERMISSION_DENIED) {
        setPermissionState('denied');
        setErrorCode('PERMISSION_DENIED');
        setErrorMsg(
          'Location permission was denied. Please enable Location access for this site in your browser settings (lock/site icon next to the URL) and try again.'
        );
      } else if (geoErr.code === geoErr.POSITION_UNAVAILABLE) {
        setPermissionState('unavailable');
        setErrorCode('GPS_UNAVAILABLE');
        setErrorMsg(
          hasActiveBarcodeSession
            ? 'GPS signal is unavailable. An authorized Barcode Attendance session is active — please ask your faculty to scan your College ID.'
            : 'Unable to acquire GPS location. Please enable device location services and try again.'
        );
      } else if (geoErr.code === geoErr.TIMEOUT) {
        setErrorCode('GPS_TIMEOUT');
        setErrorMsg('Location request timed out. Please try again.');
      } else {
        setErrorCode('GPS_ERROR');
        setErrorMsg('Unable to read device location. Please try again.');
      }
    };

    navigator.geolocation.getCurrentPosition(
      submitPosition,
      (geoErr) => {
        if (geoErr.code === geoErr.TIMEOUT || geoErr.code === geoErr.POSITION_UNAVAILABLE) {
          navigator.geolocation.getCurrentPosition(submitPosition, handleGeoFailure, {
            enableHighAccuracy: false,
            timeout: 12000,
            maximumAge: 60000,
          });
        } else {
          handleGeoFailure(geoErr);
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  const displayReceipt: GpsSuccessReceipt | null =
    receipt ??
    (session.myRecord && session.myRecord.status === 'PRESENT'
      ? {
          studentName,
          usn: studentUsn,
          subjectCode: session.subject.code,
          subjectName: session.subject.name,
          date: new Date(session.myRecord.markedAt).toISOString().slice(0, 10),
          time: new Date(session.myRecord.markedAt).toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
          method: session.myRecord.method === 'GPS' ? 'GPS' : session.myRecord.method,
          status: session.myRecord.status,
        }
      : null);

  return (
    <div className="liquid-glass rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-xs font-bold text-emerald-500">
              {session.subject.code}
            </span>
            <StatusChip status="GPS" />
            <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-300 border border-blue-500/30 font-semibold">
              {session.room}
            </span>
          </div>
          <h4 className="text-base font-bold text-slate-900 dark:text-white mt-1">
            {session.subject.name}
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {session.section.name} • {session.facultyName}
            {session.classroom?.building ? ` • ${session.classroom.building}` : ''}
          </p>
        </div>

        <div className="text-right text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5">
          <div className="flex items-center justify-end gap-1 font-mono">
            <Navigation className="h-3 w-3 text-emerald-500" />
            Geofence: {session.gpsRadiusMeters ?? 30}m
          </div>
          <div className="font-mono">
            Max Accuracy: ±{session.maxGpsAccuracyMeters ?? 30}m
          </div>
        </div>
      </div>

      {alreadyMarked && displayReceipt ? (
        <div className="rounded-xl p-4 bg-emerald-500/10 border border-emerald-500/25 space-y-3">
          <div className="flex items-center gap-2.5 text-[#16a34a] dark:text-[#4cc38a]">
            <CheckCircle2 className="h-5 w-5 shrink-0" strokeWidth={1.75} />
            <div>
              <p className="text-sm font-semibold">
                Attendance marked
              </p>
              <p className="text-xs opacity-85">
                Automatically verified via classroom GPS geofence — no faculty approval required
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs pt-1">
            <div className="rounded-xl p-2.5 bg-white/60 dark:bg-slate-900/50">
              <span className="text-[10px] uppercase text-slate-500 block">Student</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {displayReceipt.studentName}
              </span>
            </div>
            <div className="rounded-xl p-2.5 bg-white/60 dark:bg-slate-900/50">
              <span className="text-[10px] uppercase text-slate-500 block">USN</span>
              <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                {displayReceipt.usn}
              </span>
            </div>
            <div className="rounded-xl p-2.5 bg-white/60 dark:bg-slate-900/50">
              <span className="text-[10px] uppercase text-slate-500 block">Subject</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {displayReceipt.subjectCode}
              </span>
            </div>
            <div className="rounded-xl p-2.5 bg-white/60 dark:bg-slate-900/50">
              <span className="text-[10px] uppercase text-slate-500 block">Date & Time</span>
              <span className="font-mono text-slate-900 dark:text-white">
                {displayReceipt.date} {displayReceipt.time}
              </span>
            </div>
            <div className="rounded-xl p-2.5 bg-white/60 dark:bg-slate-900/50">
              <span className="text-[10px] uppercase text-slate-500 block">Method</span>
              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                {displayReceipt.method}
              </span>
            </div>
            <div className="rounded-xl p-2.5 bg-white/60 dark:bg-slate-900/50">
              <span className="text-[10px] uppercase text-slate-500 block">Status</span>
              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                {displayReceipt.status}
              </span>
            </div>
            {displayReceipt.latitude !== undefined && displayReceipt.longitude !== undefined && (
              <div className="col-span-2 sm:col-span-3 rounded-xl p-2.5 bg-white/60 dark:bg-slate-900/50 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] uppercase text-slate-500">Your GPS Location</span>
                <span className="font-mono text-[11px] text-[#111827] dark:text-[#eef0f5] tabular-nums">
                  {displayReceipt.latitude.toFixed(6)}, {displayReceipt.longitude.toFixed(6)}
                  {displayReceipt.distanceMeters !== undefined && ` • ${displayReceipt.distanceMeters}m away`}
                  {displayReceipt.accuracyMeters !== undefined && ` • ±${Math.round(displayReceipt.accuracyMeters)}m`}
                </span>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-[11px] px-3 py-2 rounded-xl bg-slate-900/5 dark:bg-white/5 border border-slate-200/50 dark:border-white/10">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <ShieldCheck className="h-3.5 w-3.5 text-blue-500" />
              Location Permission:
            </span>
            <span
              className={`font-mono font-bold uppercase ${
                permissionState === 'granted'
                  ? 'text-emerald-500'
                  : permissionState === 'denied' || permissionState === 'unavailable'
                    ? 'text-rose-500'
                    : 'text-amber-500'
              }`}
            >
              {permissionState}
            </span>
          </div>

          {errorMsg && (
            <div className="rounded-xl p-3 bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-300 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">{errorMsg}</p>
                {lastCoords && (
                  <p className="font-mono text-[11px] opacity-90 tabular-nums">
                    Your location: {lastCoords.latitude.toFixed(6)}, {lastCoords.longitude.toFixed(6)}
                    {lastCoords.distanceMeters !== undefined &&
                      ` • Distance: ${lastCoords.distanceMeters}m (Limit: ${lastCoords.allowedRadiusMeters ?? session.gpsRadiusMeters ?? 30}m)`}
                    {` • Accuracy: ±${lastCoords.accuracy}m`}
                  </p>
                )}
                {errorCode === 'PERMISSION_DENIED' && (
                  <p className="text-[11px] opacity-85">
                    Tip: In Chrome/Edge/Safari, click the site settings icon in the address bar → Location → Allow, then click Mark Attendance again.
                  </p>
                )}
              </div>
            </div>
          )}

          {session.status === 'FINALIZED' ? (
            <div className="rounded-xl p-3 bg-slate-500/10 text-xs text-slate-500 flex items-center gap-2">
              <Clock className="h-4 w-4" /> This GPS attendance session has been finalized.
            </div>
          ) : (
            <button
              type="button"
              onClick={handleMarkAttendance}
              disabled={submitting}
              className="neu-btn w-full py-3.5 px-5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verifying classroom location
                </>
              ) : (
                <>
                  <MapPin className="h-4 w-4" strokeWidth={1.5} />
                  Mark attendance
                </>
              )}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
