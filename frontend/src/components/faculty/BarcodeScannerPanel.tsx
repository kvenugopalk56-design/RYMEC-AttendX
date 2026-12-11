import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ScanBarcode,
  Camera,
  CameraOff,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Users,
  Download,
  Keyboard,
} from 'lucide-react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { apiRequest, ApiError, downloadCsv } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { ClassSessionItem, RosterStudentRow } from '../../types';
import { StatusChip } from '../ui/StatusChip';

interface BarcodeCenterPayload {
  session: ClassSessionItem;
  stats: {
    totalEnrolled: number;
    approved: number;
  };
  roster: RosterStudentRow[];
}

interface ScanSuccessResult {
  studentId: string;
  studentName: string;
  usn: string;
  subjectCode: string;
  subjectName: string;
  time: string;
  method: string;
  status: string;
}

const SUPPORTED_BARCODE_FORMATS = [
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.CODE_39,
  Html5QrcodeSupportedFormats.CODE_93,
  Html5QrcodeSupportedFormats.CODABAR,
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.ITF,
  Html5QrcodeSupportedFormats.QR_CODE,
];

export function BarcodeScannerPanel({
  sessionId,
  onSessionUpdated,
}: {
  sessionId: string;
  onSessionUpdated?: () => void;
}) {
  const { socket, pushToast } = useAuth();
  const [data, setData] = useState<BarcodeCenterPayload | null>(null);
  const [loading, setLoading] = useState(true);

  // USB Keyboard-wedge scanner state
  const [barcodeInput, setBarcodeInput] = useState('');
  const [processing, setProcessing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastScannedRef = useRef<{ value: string; time: number } | null>(null);
  const processingRef = useRef(false);

  // Camera scanner state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const qrScannerRef = useRef<Html5Qrcode | null>(null);
  const scannerElementId = `rymec-barcode-cam-${sessionId}`;

  // Feedback & recent scan
  const [lastSuccess, setLastSuccess] = useState<ScanSuccessResult | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanHistory, setScanHistory] = useState<ScanSuccessResult[]>([]);
  const [finalizing, setFinalizing] = useState(false);

  const loadCenter = useCallback(async () => {
    try {
      const res = await apiRequest<BarcodeCenterPayload>(
        `/api/sessions/${sessionId}/approval-center`
      );
      setData(res);
    } catch (err) {
      pushToast({
        title: 'Failed to load Barcode Scanner',
        message: err instanceof ApiError ? err.message : 'Server error',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    setLoading(true);
    setLastSuccess(null);
    setScanError(null);
    setScanHistory([]);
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
    }, 5000);
    return () => window.clearInterval(poll);
  }, [socket, sessionId, loadCenter]);

  // Keep USB scanner input focused
  useEffect(() => {
    if (data?.session.status !== 'FINALIZED' && !cameraActive) {
      inputRef.current?.focus();
    }
  }, [data?.session.status, cameraActive, processing]);

  const stopCamera = useCallback(async () => {
    if (qrScannerRef.current) {
      try {
        if (qrScannerRef.current.isScanning) {
          await qrScannerRef.current.stop();
        }
        qrScannerRef.current.clear();
      } catch {
        // ignore cleanup errors
      }
      qrScannerRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  // Pause camera automatically if session is finalized
  useEffect(() => {
    if (data?.session.status === 'FINALIZED' && cameraActive) {
      stopCamera();
    }
  }, [data?.session.status, cameraActive, stopCamera]);

  const processBarcode = useCallback(
    async (rawCode: string) => {
      const cleaned = rawCode.replace(/[\r\n\t]+/g, '').trim();
      if (!cleaned || processingRef.current) return;

      // Prevent accidental rapid duplicate scans within 1.8 seconds
      const now = Date.now();
      if (
        lastScannedRef.current &&
        lastScannedRef.current.value === cleaned &&
        now - lastScannedRef.current.time < 1800
      ) {
        return;
      }
      lastScannedRef.current = { value: cleaned, time: now };

      processingRef.current = true;
      setProcessing(true);
      setScanError(null);
      try {
        const res = await apiRequest<ScanSuccessResult>(
          `/api/sessions/${sessionId}/barcode-scan`,
          {
            method: 'POST',
            body: JSON.stringify({ barcode: cleaned }),
          }
        );
        setLastSuccess(res);
        setScanHistory((prev) => [res, ...prev.slice(0, 14)]);
        // Subtle confirmation beep
        try {
          const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          if (AudioCtx) {
            const ctx = new AudioCtx();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = 880;
            gain.gain.value = 0.08;
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.09);
          }
        } catch {
          // ignore audio restriction
        }
        await loadCenter();
      } catch (err) {
        const msg = err instanceof ApiError ? err.message : 'Barcode scan failed';
        setScanError(msg);
      } finally {
        processingRef.current = false;
        setProcessing(false);
        setBarcodeInput('');
        if (!cameraActive) {
          setTimeout(() => inputRef.current?.focus(), 20);
        }
      }
    },
    [sessionId, loadCenter, cameraActive]
  );

  const handleUsbSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (processing || !barcodeInput.trim()) return;
    await processBarcode(barcodeInput);
  };

  const startCamera = async () => {
    setCameraError(null);
    try {
      setCameraActive(true);
      await new Promise((r) => setTimeout(r, 80));
      const scanner = new Html5Qrcode(scannerElementId, {
        formatsToSupport: SUPPORTED_BARCODE_FORMATS,
        experimentalFeatures: { useBarCodeDetectorIfSupported: true },
        verbose: false,
      });
      qrScannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        {
          fps: 20,
          qrbox: (viewfinderWidth, viewfinderHeight) => ({
            width: Math.min(360, Math.floor(viewfinderWidth * 0.85)),
            height: Math.min(200, Math.floor(viewfinderHeight * 0.55)),
          }),
          disableFlip: false,
        },
        (decodedText) => {
          processBarcode(decodedText);
        },
        () => {
          // ignore frame-level decode misses
        }
      );
    } catch (err) {
      setCameraActive(false);
      setCameraError(
        err instanceof Error
          ? `Camera unavailable or permission denied: ${err.message}`
          : 'Unable to access camera. Please allow camera permission or use a USB barcode scanner.'
      );
    }
  };

  const handleEndSession = async () => {
    setFinalizing(true);
    try {
      await stopCamera();
      await apiRequest(`/api/sessions/${sessionId}/finalize`, {
        method: 'POST',
        body: JSON.stringify({ excusedStudentIds: [] }),
      });
      await loadCenter();
      onSessionUpdated?.();
      pushToast({
        title: 'Barcode Attendance Ended',
        message: 'Session finalized and remaining students marked ABSENT.',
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
        Loading College ID Barcode Scanner...
      </div>
    );
  }

  const { session, roster } = data;
  const isFinalized = session.status === 'FINALIZED';
  const presentCount = roster.filter((r) => r.finalRecord?.status === 'PRESENT').length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="liquid-glass rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold text-violet-500">
              {session.subject.code}
            </span>
            <span className="font-mono text-xs px-2 py-0.5 rounded bg-blue-500/15 text-blue-600 dark:text-blue-300 border border-blue-500/25 font-semibold">
              {session.section.name}
            </span>
            <StatusChip status="BARCODE_SCAN" />
            <StatusChip status={session.status} />
          </div>
          <h3 className="text-lg font-semibold text-[#111827] dark:text-[#eef0f5] mt-1">
            {session.subject.name}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Room {session.room} • Total Present: <strong className="text-emerald-500">{presentCount}</strong> / {roster.length}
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

      {/* Scanner Controls + Live Result */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="liquid-glass rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold flex items-center gap-2">
              <ScanBarcode className="h-4 w-4 text-violet-500" />
              College ID Barcode Scanner
            </h4>
            <StatusChip
              status={
                isFinalized
                  ? 'PAUSED'
                  : processing
                    ? 'VERIFYING'
                    : cameraActive
                      ? 'CAMERA_ACTIVE'
                      : 'USB_READY'
              }
            />
          </div>

          {!isFinalized ? (
            <>
              {/* Method 1: USB Keyboard-wedge Barcode Scanner */}
              <form onSubmit={handleUsbSubmit} className="space-y-2">
                <label className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                  <Keyboard className="h-3.5 w-3.5 text-blue-500" />
                  USB Barcode Scanner / Manual ID Entry (Press Enter)
                </label>
                <div className="flex gap-2">
                  <input
                    ref={inputRef}
                    type="text"
                    value={barcodeInput}
                    onChange={(e) => setBarcodeInput(e.target.value)}
                    placeholder="Scan student ID barcode (e.g. RYMEC-ID-3VC22CS001)..."
                    autoFocus
                    className="neu-input flex-1 font-mono text-xs"
                  />
                  <button
                    type="submit"
                    disabled={processing || !barcodeInput.trim()}
                    className="neu-btn px-4 py-2 text-xs bg-violet-600 hover:bg-violet-500 text-white"
                  >
                    {processing ? 'Scanning...' : 'Verify'}
                  </button>
                </div>
              </form>

              {/* Method 2: Camera Barcode Scanner */}
              <div className="pt-2 border-t border-slate-200/60 dark:border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">
                    Device Camera Barcode Scanner
                  </span>
                  {cameraActive ? (
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="neu-btn px-3 py-1.5 text-xs bg-rose-500/15 text-rose-500 flex items-center gap-1.5"
                    >
                      <CameraOff className="h-3.5 w-3.5" /> Stop Camera
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={startCamera}
                      className="neu-btn px-3 py-1.5 text-xs bg-blue-600 text-white flex items-center gap-1.5"
                    >
                      <Camera className="h-3.5 w-3.5" /> Start Camera Scanner
                    </button>
                  )}
                </div>

                {cameraError && (
                  <div className="rounded-xl p-2.5 bg-amber-500/10 border border-amber-500/30 text-xs text-amber-600 dark:text-amber-300">
                    {cameraError}
                  </div>
                )}

                {cameraActive && (
                  <div
                    id={scannerElementId}
                    className="w-full overflow-hidden rounded-xl border border-violet-500/30 bg-black/80 min-h-[220px]"
                  />
                )}
              </div>
            </>
          ) : (
            <div className="rounded-xl p-4 bg-slate-500/10 text-xs text-slate-500">
              Session is finalized. Barcode scanning is paused.
            </div>
          )}

          {/* Scan Feedback */}
          {scanError && (
            <div className="rounded-xl p-3 bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-300 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span className="font-semibold">{scanError}</span>
            </div>
          )}

          {lastSuccess && (
            <div className="rounded-2xl p-4 bg-emerald-500/10 border border-emerald-500/30 space-y-2">
              <div className="flex items-center gap-2 text-[#16a34a] dark:text-[#4cc38a]">
                <CheckCircle2 className="h-5 w-5 shrink-0" strokeWidth={1.75} />
                <span className="text-xs font-semibold">
                  Student identified
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                <div>
                  <span className="text-[10px] text-slate-500 block">Name</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {lastSuccess.studentName}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">USN</span>
                  <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                    {lastSuccess.usn}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Time</span>
                  <span className="font-mono">{lastSuccess.time}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Subject</span>
                  <span className="font-semibold">{lastSuccess.subjectCode}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Method</span>
                  <span className="font-mono font-bold text-violet-500">BARCODE</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Status</span>
                  <span className="font-mono font-bold text-emerald-500">PRESENT</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Recently Scanned Students */}
        <div className="liquid-glass rounded-2xl p-5 space-y-3">
          <h4 className="text-sm font-bold flex items-center gap-2">
            <Users className="h-4 w-4 text-emerald-500" />
            Recently Scanned ({scanHistory.length})
          </h4>
          {scanHistory.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-300/60 dark:border-white/10 rounded-xl">
              Scan a student&apos;s College ID card to record PRESENT immediately.
            </div>
          ) : (
            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {scanHistory.map((item, idx) => (
                <div
                  key={`${item.studentId}-${idx}`}
                  className="rounded-xl p-3 bg-slate-900/5 dark:bg-white/5 border border-slate-200/50 dark:border-white/10 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-mono font-bold text-blue-500">{item.usn}</span>
                    <span className="font-semibold ml-2 text-slate-900 dark:text-white">
                      {item.studentName}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-slate-400">{item.time}</span>
                    <StatusChip status="PRESENT" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Live Attendance Table */}
      <div className="liquid-glass rounded-2xl p-5">
        <h4 className="text-sm font-bold mb-3">
          Live Section Attendance Register ({presentCount}/{roster.length} Present)
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#111827]/10 dark:border-white/10 text-[#6b7487] dark:text-[#7a8296] text-xs">
                <th className="py-2.5 pr-3 font-medium">USN</th>
                <th className="py-2.5 px-3 font-medium">Student</th>
                <th className="py-2.5 px-3 font-medium">Registered barcode</th>
                <th className="py-2.5 px-3 font-medium">Method</th>
                <th className="py-2.5 px-3 font-medium">Marked at</th>
                <th className="py-2.5 pl-3 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
              {roster.map((row) => (
                <tr key={row.studentId}>
                  <td className="py-2.5 pr-3 font-mono font-bold text-blue-500">{row.usn}</td>
                  <td className="py-2.5 px-3 font-semibold">{row.fullName}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">
                    {row.barcodeToken || 'Unregistered'}
                  </td>
                  <td className="py-2.5 px-3">
                    {row.finalRecord?.method ? (
                      <StatusChip status={row.finalRecord.method} />
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">
                    {row.finalRecord
                      ? new Date(row.finalRecord.markedAt).toLocaleTimeString()
                      : '—'}
                  </td>
                  <td className="py-2.5 pl-3 text-right">
                    <StatusChip status={row.finalRecord?.status ?? 'PENDING_SCAN'} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
