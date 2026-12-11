import React, { useCallback, useEffect, useRef, useState } from 'react';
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
  MapPin,
  ScanBarcode,
  KeyRound,
} from 'lucide-react';
import { apiRequest, ApiError, downloadCsv } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { AppShell, NavTab } from '../components/layout/AppShell';
import { ClayMetricCard } from '../components/ui/ClayMetricCard';
import { StatusChip } from '../components/ui/StatusChip';
import { LiveApprovalCenter } from '../components/faculty/LiveApprovalCenter';
import { GpsSessionPanel } from '../components/faculty/GpsSessionPanel';
import { BarcodeScannerPanel } from '../components/faculty/BarcodeScannerPanel';
import { IntegrityDisciplinaryMonitor } from '../components/monitoring/IntegrityDisciplinaryMonitor';
import { AttendanceMethodType, ClassSessionItem, ClassroomItem } from '../types';

const VTU_BRANCH_OPTIONS = [
  { code: 'CSE', name: 'Computer Science & Engineering' },
  { code: 'ISE', name: 'Information Science & Engineering' },
  { code: 'DS', name: 'Data Science (CSE - DS)' },
  { code: 'CYBER', name: 'Cyber Security (CSE - CY)' },
  { code: 'ECE', name: 'Electronics & Communication' },
  { code: 'EEE', name: 'Electrical & Electronics' },
  { code: 'MECH', name: 'Mechanical Engineering' },
  { code: 'CIVIL', name: 'Civil Engineering' },
];
const VTU_SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];
const VTU_SECTIONS = ['A', 'B', 'C', 'D'];

interface MetadataLite {
  departments: Array<{ id: string; code: string; name: string }>;
  semesters: Array<{ id: string; number: number; label: string }>;
  subjects: Array<{
    id: string;
    code: string;
    name: string;
    scheme?: string;
    departmentId: string;
    semesterId: string;
    department?: { code: string };
    semester?: { number: number; label: string };
  }>;
  sections: Array<{
    id: string;
    name: string;
    departmentId: string;
    semesterId: string;
    roomDefault?: string | null;
    department?: { code: string };
    semester?: { number: number; label: string };
    _count?: { students: number };
  }>;
  students: Array<{
    id: string;
    usn: string;
    accommodation?: string | null;
    departmentId: string;
    sectionId: string;
    department: { code: string };
    section: { id: string; name: string; semesterId: string; semester?: { number: number } };
    user: { id: string; fullName: string; email: string; isActive: boolean };
  }>;
  classrooms?: ClassroomItem[];
}

export function FacultyDashboard() {
  const { user, pushToast } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [sessions, setSessions] = useState<ClassSessionItem[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [metadata, setMetadata] = useState<MetadataLite | null>(null);
  const [loading, setLoading] = useState(true);

  // Start New Class Session form state (Branch, Sem, Section -> VTU Subject + Classroom)
  const [showNewSession, setShowNewSession] = useState(false);
  const [newBranch, setNewBranch] = useState(user?.department?.code || 'CSE');
  const [newSemester, setNewSemester] = useState(5);
  const [newSecLetter, setNewSecLetter] = useState('A');
  const [newSubjId, setNewSubjId] = useState('');
  const [newRoom, setNewRoom] = useState('AB-304');
  const [newMethod, setNewMethod] = useState<AttendanceMethodType>('DYNAMIC_CODE');
  const [newGpsRadius, setNewGpsRadius] = useState<number>(30);
  const [newTopic, setNewTopic] = useState('');
  const [creatingSession, setCreatingSession] = useState(false);
  const hasInitializedBranch = useRef(false);

  // Section Directory filter state
  const [dirBranchFilter, setDirBranchFilter] = useState<string>('ALL');
  const [dirSemFilter, setDirSemFilter] = useState<string>('ALL');

  // Inline Add Subject state inside Start Session Modal
  const [showAddSubject, setShowAddSubject] = useState(false);
  const [addSubjCode, setAddSubjCode] = useState('');
  const [addSubjName, setAddSubjName] = useState('');
  const [addSubjScheme, setAddSubjScheme] = useState('VTU 2022');
  const [addSubjCredits, setAddSubjCredits] = useState(4);
  const [addingSubject, setAddingSubject] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [sessList, meta] = await Promise.all([
        apiRequest<ClassSessionItem[]>('/api/sessions'),
        apiRequest<MetadataLite>('/api/admin/metadata'),
      ]);
      setSessions(sessList);
      setMetadata(meta);

      if (!hasInitializedBranch.current) {
        hasInitializedBranch.current = true;
        const defaultBranch = user?.department?.code || meta.departments[0]?.code || 'CSE';
        setNewBranch(defaultBranch);
        const firstActiveRoom = meta.classrooms?.find((c) => c.isActive);
        if (firstActiveRoom) {
          setNewRoom(firstActiveRoom.name);
        }
      }

      const preferred =
        sessList.find((s) => s.status === 'VERIFICATION_OPEN' || s.status === 'ACTIVE') ??
        sessList.find((s) => s.status === 'SCHEDULED') ??
        sessList[0];
      setSelectedSessionId((prev) =>
        prev && sessList.some((s) => s.id === prev) ? prev : preferred?.id || null
      );
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [user?.department?.code]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const onFocus = () => {
      if (!showNewSession) loadData();
    };
    window.addEventListener('focus', onFocus);
    const timer = window.setInterval(() => {
      if (!showNewSession && document.visibilityState === 'visible') {
        loadData();
      }
    }, 6000);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.clearInterval(timer);
    };
  }, [loadData, showNewSession]);

  // Filter VTU subjects dynamically matching chosen Branch + Semester
  const matchingVtuSubjects = React.useMemo(() => {
    if (!metadata) return [];
    return metadata.subjects.filter((sub) => {
      const bCode = sub.department?.code || metadata.departments.find((d) => d.id === sub.departmentId)?.code;
      const sNum = sub.semester?.number || metadata.semesters.find((s) => s.id === sub.semesterId)?.number;
      return bCode === newBranch && sNum === newSemester;
    });
  }, [metadata, newBranch, newSemester]);

  useEffect(() => {
    if (matchingVtuSubjects.length > 0 && !matchingVtuSubjects.some((s) => s.id === newSubjId)) {
      setNewSubjId(matchingVtuSubjects[0].id);
    } else if (matchingVtuSubjects.length === 0) {
      setNewSubjId('');
    }
  }, [matchingVtuSubjects, newSubjId]);

  const handleAddCustomSubject = async () => {
    if (!addSubjCode.trim() || !addSubjName.trim()) return;
    setAddingSubject(true);
    try {
      const created = await apiRequest<{
        id: string;
        code: string;
        name: string;
        scheme?: string;
        departmentId: string;
        semesterId: string;
      }>('/api/admin/subjects', {
        method: 'POST',
        body: JSON.stringify({
          code: addSubjCode.toUpperCase().trim(),
          name: addSubjName.trim(),
          scheme: addSubjScheme.trim() || 'VTU 2022',
          credits: Number(addSubjCredits) || 4,
          branch: newBranch,
          semester: newSemester,
        }),
      });
      setMetadata((prev) => {
        if (!prev) return prev;
        const withoutDup = prev.subjects.filter((s) => s.id !== created.id);
        return {
          ...prev,
          subjects: [
            ...withoutDup,
            {
              ...created,
              department: { code: newBranch },
              semester: { number: newSemester, label: `Semester ${newSemester}` },
            },
          ],
        };
      });
      setNewSubjId(created.id);
      setAddSubjCode('');
      setAddSubjName('');
      setShowAddSubject(false);
      await loadData();
      setNewSubjId(created.id);
      pushToast({
        title: 'Subject Added',
        message: `${created.code} — ${created.name} added to ${newBranch} Sem ${newSemester}.`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Failed to Add Subject',
        message: err instanceof ApiError ? err.message : 'Unable to add subject',
        variant: 'error',
      });
    } finally {
      setAddingSubject(false);
    }
  };

  const selectedSectionCode = `${newBranch}-${newSemester}${newSecLetter}`;
  const selectedSectionStudentsCount = React.useMemo(() => {
    if (!metadata) return 0;
    return metadata.students.filter((st) => st.section.name === selectedSectionCode).length;
  }, [metadata, selectedSectionCode]);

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
    if (creatingSession) return;
    setCreatingSession(true);
    try {
      let teacherCoords: { gpsLatitude?: number; gpsLongitude?: number } = {};
      if (newMethod === 'GPS') {
        if (!('geolocation' in navigator)) {
          throw new Error('GPS is not supported by your browser.');
        }
        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(
            resolve,
            (err) => {
              if (err.code === err.TIMEOUT || err.code === err.POSITION_UNAVAILABLE) {
                navigator.geolocation.getCurrentPosition(resolve, reject, {
                  enableHighAccuracy: false,
                  timeout: 12000,
                  maximumAge: 60000,
                });
              } else {
                reject(err);
              }
            },
            {
              enableHighAccuracy: true,
              timeout: 10000,
              maximumAge: 0,
            }
          );
        }).catch((geoErr: GeolocationPositionError) => {
          if (geoErr?.code === 1) {
            throw new Error(
              'Location permission denied. Please allow location access to anchor GPS attendance at your classroom.'
            );
          }
          throw new Error('Unable to read your current GPS location. Please try again.');
        });
        teacherCoords = {
          gpsLatitude: pos.coords.latitude,
          gpsLongitude: pos.coords.longitude,
        };
      }

      const created = await apiRequest<ClassSessionItem>('/api/sessions', {
        method: 'POST',
        body: JSON.stringify({
          subjectId: newSubjId,
          branch: newBranch,
          semester: newSemester,
          section: newSecLetter,
          room: newRoom,
          topic: newTopic || undefined,
          attendanceMethod: newMethod,
          gpsRadiusMeters: newMethod === 'GPS' ? newGpsRadius : undefined,
          ...teacherCoords,
          openInFinalWindowNow: true,
        }),
      });
      setSessions((prev) => [created, ...prev.filter((s) => s.id !== created.id)]);
      setShowNewSession(false);
      setNewTopic('');
      setSelectedSessionId(created.id);
      setActiveTab('approval');
      await loadData();
      pushToast({
        title: `Live Session Started (${selectedSectionCode})`,
        message:
          newMethod === 'GPS'
            ? `GPS geofence anchored at your location (${newRoom}, ${newGpsRadius}m radius). Nearby students can mark attendance now.`
            : newMethod === 'BARCODE_SCAN'
              ? `Barcode scanner ready for ${newRoom}. Scan student College IDs.`
              : `Classroom ${newRoom} ready. Click Generate Code to open attendance.`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Creation Failed',
        message: err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Error',
        variant: 'error',
      });
    } finally {
      setCreatingSession(false);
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
        <div className="liquid-glass rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="font-mono text-xs font-medium text-[#2563EB] dark:text-[#3B82F6]">
              {user?.faculty?.employeeCode} • {user?.department?.code || 'CSE'}
            </span>
            <h1 className="text-2xl font-semibold text-[#111827] dark:text-[#eef0f5] mt-1">
              {user?.fullName} — Faculty Operations
            </h1>
            <p className="text-xs text-[#6b7487] dark:text-[#7a8296]">
              Generate 90s dynamic codes, verify classroom presence, and finalize section attendance
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNewSession(true)}
            className="neu-btn px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs flex items-center gap-2"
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

                <div className="grid grid-cols-1 xl:grid-cols-[1.1fr_0.9fr] gap-5">
                  <div className="liquid-glass rounded-2xl p-5 space-y-3">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Class Sessions
                    </h3>
                    {sessions.length === 0 ? (
                      <div className="rounded-xl p-6 bg-slate-900/5 dark:bg-white/5 border border-dashed border-slate-300/60 dark:border-white/10 text-center space-y-2">
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          No class sessions launched yet. Select Branch, Semester, Section, VTU Subject & Classroom to begin.
                        </p>
                        <button
                          type="button"
                          onClick={() => setShowNewSession(true)}
                          className="neu-btn px-4 py-2 text-xs bg-blue-600 text-white inline-flex items-center gap-1.5"
                        >
                          <Plus className="h-3.5 w-3.5" /> Start New Class Session
                        </button>
                      </div>
                    ) : (
                      sessions.slice(0, 6).map((s) => (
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
                                {s.section.name} • Room {s.room}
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
                      ))
                    )}
                  </div>

                  {/* Collected Students by Section Directory */}
                  <div className="liquid-glass rounded-2xl p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                          <Users className="h-4 w-4 text-blue-500" />
                          Registered Students by Section
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Students collected per Branch, Semester & Section
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={dirBranchFilter}
                          onChange={(e) => setDirBranchFilter(e.target.value)}
                          className="neu-input py-1 px-2 text-xs"
                        >
                          <option value="ALL">All Branches</option>
                          {VTU_BRANCH_OPTIONS.map((b) => (
                            <option key={b.code} value={b.code}>
                              {b.code}
                            </option>
                          ))}
                        </select>
                        <select
                          value={dirSemFilter}
                          onChange={(e) => setDirSemFilter(e.target.value)}
                          className="neu-input py-1 px-2 text-xs"
                        >
                          <option value="ALL">All Sems</option>
                          {VTU_SEMESTERS.map((n) => (
                            <option key={n} value={String(n)}>
                              Sem {n}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {(() => {
                      const students = (metadata?.students || []).filter((st) => {
                        if (dirBranchFilter !== 'ALL' && st.department.code !== dirBranchFilter) return false;
                        if (dirSemFilter !== 'ALL' && String(st.section.semester?.number || '') !== dirSemFilter) {
                          return false;
                        }
                        return true;
                      });

                      if (students.length === 0) {
                        return (
                          <div className="rounded-xl p-6 bg-slate-900/5 dark:bg-white/5 border border-dashed border-slate-300/60 dark:border-white/10 text-center text-xs text-slate-500">
                            No registered students found for this filter yet. Students registering via the portal will automatically appear under their Branch, Semester & Section.
                          </div>
                        );
                      }

                      const grouped = students.reduce<Record<string, typeof students>>((acc, st) => {
                        const key = st.section.name;
                        acc[key] = acc[key] || [];
                        acc[key].push(st);
                        return acc;
                      }, {});

                      return (
                        <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                          {Object.entries(grouped).map(([secName, list]) => {
                            const sample = list[0];
                            const secLetter = secName.slice(-1);
                            const semNum = sample.section.semester?.number || 5;
                            return (
                              <div
                                key={secName}
                                className="rounded-xl p-3 bg-slate-900/5 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 space-y-2"
                              >
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono text-xs font-bold text-blue-500 px-2 py-0.5 rounded bg-blue-500/10 border border-blue-500/20">
                                      {secName}
                                    </span>
                                    <span className="text-[11px] text-slate-500 font-semibold">
                                      {list.length} Registered Student{list.length === 1 ? '' : 's'}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setNewBranch(sample.department.code);
                                      setNewSemester(semNum);
                                      if (VTU_SECTIONS.includes(secLetter)) setNewSecLetter(secLetter);
                                      setShowNewSession(true);
                                    }}
                                    className="text-[11px] font-semibold text-blue-500 hover:underline"
                                  >
                                    + Start Class
                                  </button>
                                </div>
                                <div className="space-y-1.5">
                                  {list.map((st) => (
                                    <div
                                      key={st.id}
                                      className="flex items-center justify-between text-xs py-1 px-2 rounded-lg bg-white/60 dark:bg-slate-950/40"
                                    >
                                      <div>
                                        <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                                          {st.usn}
                                        </span>
                                        <span className="ml-2 font-medium text-slate-700 dark:text-slate-300">
                                          {st.user.fullName}
                                        </span>
                                      </div>
                                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-violet-500/10 text-violet-500 border border-violet-500/20">
                                        {st.accommodation || 'Day Scholar'}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'approval' && (
              <div className="space-y-4">
                <div className="liquid-glass rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-medium text-[#4b5565] dark:text-[#a3a9b8]">
                    Active session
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
                  (() => {
                    const activeSess = sessions.find((s) => s.id === selectedSessionId);
                    if (activeSess?.attendanceMethod === 'GPS') {
                      return <GpsSessionPanel sessionId={selectedSessionId} onSessionUpdated={loadData} />;
                    }
                    if (activeSess?.attendanceMethod === 'BARCODE_SCAN') {
                      return <BarcodeScannerPanel sessionId={selectedSessionId} onSessionUpdated={loadData} />;
                    }
                    return <LiveApprovalCenter sessionId={selectedSessionId} onSessionUpdated={loadData} />;
                  })()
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
                      <tr className="border-b border-[#111827]/10 dark:border-white/10 text-xs text-[#6b7487] dark:text-[#7a8296]">
                        <th className="py-2.5 px-2 font-medium">Date</th>
                        <th className="py-2.5 px-2 font-medium">Subject</th>
                        <th className="py-2.5 px-2 font-medium">Section</th>
                        <th className="py-2.5 px-2 font-medium">Topic</th>
                        <th className="py-2.5 px-2 font-medium">Method</th>
                        <th className="py-2.5 px-2 font-medium">Status</th>
                        <th className="py-2.5 px-2 font-medium">Records</th>
                        <th className="py-2.5 px-2 font-medium text-right">Report</th>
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
                            <StatusChip status={s.attendanceMethod || 'DYNAMIC_CODE'} />
                          </td>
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
            className="liquid-glass-elevated rounded-2xl p-6 max-w-lg w-full space-y-4"
          >
            <div>
              <h4 className="text-base font-bold">Start New Class Session</h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Select Branch, Semester, Section, VTU Scheme Subject & Classroom Number
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="text-xs font-semibold text-slate-500">Branch</label>
                <select
                  value={newBranch}
                  onChange={(e) => setNewBranch(e.target.value)}
                  className="neu-input w-full mt-1 text-xs"
                >
                  {VTU_BRANCH_OPTIONS.map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.code}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500">Semester</label>
                <select
                  value={newSemester}
                  onChange={(e) => setNewSemester(Number(e.target.value))}
                  className="neu-input w-full mt-1 text-xs"
                >
                  {VTU_SEMESTERS.map((sem) => (
                    <option key={sem} value={sem}>
                      Sem {sem}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500">Section</label>
                <select
                  value={newSecLetter}
                  onChange={(e) => setNewSecLetter(e.target.value)}
                  className="neu-input w-full mt-1 text-xs"
                >
                  {VTU_SECTIONS.map((sec) => {
                    const code = `${newBranch}-${newSemester}${sec}`;
                    const cnt = metadata.students.filter((st) => st.section.name === code).length;
                    return (
                      <option key={sec} value={sec}>
                        Sec {sec} ({cnt})
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            <div className="rounded-xl px-3 py-2 bg-blue-500/10 border border-blue-500/20 flex items-center justify-between text-xs">
              <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                Target Section: {selectedSectionCode}
              </span>
              <span className="text-slate-600 dark:text-slate-300 font-semibold">
                {selectedSectionStudentsCount} Registered Student{selectedSectionStudentsCount === 1 ? '' : 's'}
              </span>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-500">
                  VTU Scheme Subject ({newBranch} • Sem {newSemester})
                </label>
                <button
                  type="button"
                  onClick={() => setShowAddSubject((prev) => !prev)}
                  className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                >
                  <Plus className="h-3 w-3" /> {showAddSubject ? 'Close Add Subject' : 'Add Missing Subject'}
                </button>
              </div>

              {matchingVtuSubjects.length > 0 ? (
                <select
                  value={newSubjId}
                  onChange={(e) => setNewSubjId(e.target.value)}
                  required
                  className="neu-input w-full mt-1 text-xs"
                >
                  {matchingVtuSubjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.code} — {sub.name} ({sub.scheme || 'VTU 2022'})
                    </option>
                  ))}
                </select>
              ) : (
                <div className="mt-1 rounded-xl p-3 bg-amber-500/10 border border-amber-500/30 text-xs text-amber-600 dark:text-amber-300">
                  No subject found for <strong>{newBranch} Sem {newSemester}</strong>. Add one using the form below.
                </div>
              )}

              {(showAddSubject || matchingVtuSubjects.length === 0) && (
                <div className="mt-2 rounded-xl p-3 bg-slate-900/5 dark:bg-white/5 border border-blue-500/30 space-y-2.5">
                  <p className="text-[11px] font-bold text-blue-500">
                    Add New Subject to {newBranch} • Semester {newSemester}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={addSubjCode}
                      onChange={(e) => setAddSubjCode(e.target.value.toUpperCase())}
                      placeholder="Code (e.g. BCS515C)"
                      className="neu-input w-full py-1.5 px-2.5 text-xs font-mono uppercase"
                    />
                    <select
                      value={addSubjScheme}
                      onChange={(e) => setAddSubjScheme(e.target.value)}
                      className="neu-input w-full py-1.5 px-2 text-xs"
                    >
                      <option value="VTU 2022">VTU 2022 Scheme</option>
                      <option value="VTU 2021">VTU 2021 Scheme</option>
                      <option value="VTU 2024">VTU 2024 Scheme</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-[1fr_72px] gap-2">
                    <input
                      type="text"
                      value={addSubjName}
                      onChange={(e) => setAddSubjName(e.target.value)}
                      placeholder="Subject Name (e.g. DevOps Engineering)"
                      className="neu-input w-full py-1.5 px-2.5 text-xs"
                    />
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={addSubjCredits}
                      onChange={(e) => setAddSubjCredits(Number(e.target.value))}
                      title="Credits"
                      className="neu-input w-full py-1.5 px-2 text-xs font-mono text-center"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAddCustomSubject}
                    disabled={addingSubject || !addSubjCode.trim() || !addSubjName.trim()}
                    className="neu-btn w-full py-2 text-xs bg-emerald-600 hover:bg-emerald-500 text-white font-semibold disabled:opacity-50"
                  >
                    {addingSubject ? 'Saving Subject...' : `Save & Select Subject for ${newBranch} Sem ${newSemester}`}
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-500 block mb-1.5">
                Attendance Method
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setNewMethod('DYNAMIC_CODE')}
                  className={`rounded-xl p-2.5 text-left border text-xs transition-all ${
                    newMethod === 'DYNAMIC_CODE'
                      ? 'bg-blue-600/15 border-blue-500 text-blue-600 dark:text-blue-300 font-bold'
                      : 'bg-slate-900/5 dark:bg-white/5 border-slate-200/60 dark:border-white/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <KeyRound className="h-4 w-4 mb-1 text-blue-500" />
                  <div className="font-bold">Dynamic Code</div>
                  <div className="text-[10px] opacity-75">90s 6-char code</div>
                </button>
                <button
                  type="button"
                  onClick={() => setNewMethod('GPS')}
                  className={`rounded-xl p-2.5 text-left border text-xs transition-all ${
                    newMethod === 'GPS'
                      ? 'bg-emerald-600/15 border-emerald-500 text-emerald-600 dark:text-emerald-300 font-bold'
                      : 'bg-slate-900/5 dark:bg-white/5 border-slate-200/60 dark:border-white/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <MapPin className="h-4 w-4 mb-1 text-emerald-500" />
                  <div className="font-bold">GPS Geofence</div>
                  <div className="text-[10px] opacity-75">Auto-verify location</div>
                </button>
                <button
                  type="button"
                  onClick={() => setNewMethod('BARCODE_SCAN')}
                  className={`rounded-xl p-2.5 text-left border text-xs transition-all ${
                    newMethod === 'BARCODE_SCAN'
                      ? 'bg-violet-600/15 border-violet-500 text-violet-600 dark:text-violet-300 font-bold'
                      : 'bg-slate-900/5 dark:bg-white/5 border-slate-200/60 dark:border-white/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <ScanBarcode className="h-4 w-4 mb-1 text-violet-500" />
                  <div className="font-bold">ID Barcode</div>
                  <div className="text-[10px] opacity-75">USB / Camera scan</div>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500">Classroom Number</label>
                <input
                  type="text"
                  required
                  value={newRoom}
                  onChange={(e) => setNewRoom(e.target.value)}
                  placeholder="e.g. AB-304"
                  className="neu-input w-full mt-1 text-xs font-mono"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500">Lecture Topic (Optional)</label>
                <input
                  type="text"
                  value={newTopic}
                  onChange={(e) => setNewTopic(e.target.value)}
                  placeholder="e.g. Module 1 Overview"
                  className="neu-input w-full mt-1 text-xs"
                />
              </div>
            </div>

            {newMethod === 'GPS' && (
              <div className="space-y-2.5">
                <div>
                  <label className="text-xs font-semibold text-slate-500 block mb-1.5">
                    GPS Geofence Radius
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {[10, 15, 20, 30].map((radius) => (
                      <button
                        key={radius}
                        type="button"
                        onClick={() => setNewGpsRadius(radius)}
                        className={`rounded-xl py-2 px-2.5 text-center border text-xs font-mono transition-all ${
                          newGpsRadius === radius
                            ? 'bg-emerald-600/15 border-emerald-500 text-emerald-600 dark:text-emerald-300 font-bold'
                            : 'bg-slate-900/5 dark:bg-white/5 border-slate-200/60 dark:border-white/10 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {radius} meters
                      </button>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl px-3 py-2 bg-emerald-500/10 border border-emerald-500/25 text-[11px] text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  Your current GPS location will be anchored with a {newGpsRadius}m radius when you launch this session.
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowNewSession(false)}
                className="neu-btn px-4 py-2 text-xs bg-slate-500/15"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingSession || !newSubjId || !newRoom.trim()}
                className="neu-btn px-4 py-2 text-xs bg-blue-600 text-white disabled:opacity-50"
              >
                {creatingSession ? 'Launching...' : 'Launch Session'}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
