import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  ShieldAlert,
  Users,
  Settings,
  Download,
  Building2,
  Percent,
  AlertTriangle,
  UserPlus,
  BookOpen,
  FileText,
  Database,
  RefreshCw,
  MapPin,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
} from 'recharts';
import { apiRequest, ApiError, downloadCsv } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { AppShell, NavTab } from '../components/layout/AppShell';
import { ClayMetricCard } from '../components/ui/ClayMetricCard';
import { AIInsightsPanel } from '../components/monitoring/AIInsightsPanel';
import { IntegrityDisciplinaryMonitor } from '../components/monitoring/IntegrityDisciplinaryMonitor';
import { GpsAndBarcodeAdminPanel } from '../components/admin/GpsAndBarcodeAdminPanel';

interface AdminOverview {
  kpis: {
    totalStudents: number;
    totalFaculty: number;
    totalDepartments: number;
    activeSessions: number;
    overallAttendancePct: number;
    lowAttendanceCount: number;
    confirmedIncidents: number;
    pendingAppeals: number;
    openProxyAlerts: number;
  };
  lowAttendanceStudents: Array<{
    studentId: string;
    usn: string;
    fullName: string;
    section: string;
    total: number;
    present: number;
    percentage: number;
  }>;
  subjectAnalytics: Array<{
    subjectId: string;
    code: string;
    name: string;
    departmentCode: string;
    attendancePct: number;
    totalRecords: number;
  }>;
  departmentComparison: Array<{
    code: string;
    name: string;
    students: number;
    faculty: number;
    attendancePct: number;
  }>;
  attendanceTrend: Array<{
    date: string;
    present: number;
    absent: number;
    rate: number;
  }>;
  aiInsights: {
    source: string;
    summary: string;
    insights: Array<{ title: string; severity: string; explanation: string; metric: string }>;
  };
}

interface AdminMetadata {
  departments: Array<{ id: string; code: string; name: string }>;
  semesters: Array<{ id: string; label: string }>;
  sections: Array<{ id: string; name: string; departmentId: string; semesterId: string }>;
  subjects: Array<{ id: string; code: string; name: string }>;
  faculty: Array<{ id: string; employeeCode: string; user: { id: string; fullName: string; email: string; isActive: boolean }; department: { code: string } }>;
  students: Array<{ id: string; usn: string; user: { id: string; fullName: string; email: string; isActive: boolean }; department: { code: string }; section: { name: string } }>;
  policies: Array<{
    id: string;
    departmentId: string | null;
    minAttendancePct: number;
    codeValiditySeconds: number;
    finalWindowMinutes: number;
    enforceFinalWindow: boolean;
    maxDevicesPerStudent: number;
    requireDeviceApproval: boolean;
    escalateAfterConfirmedCount: number;
    gpsEnabled?: boolean;
    barcodeEnabled?: boolean;
    defaultGpsRadiusMeters?: number;
    maxGpsAccuracyMeters?: number;
    department?: { code: string } | null;
  }>;
}

interface AuditEntry {
  id: string;
  action: string;
  entityType: string;
  createdAt: string;
  ipAddress?: string | null;
  user?: { fullName: string; email: string } | null;
}

export function AdminDashboard() {
  const { user, pushToast } = useAuth();
  const [activeTab, setActiveTab] = useState('analytics');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [metadata, setMetadata] = useState<AdminMetadata | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [dbTables, setDbTables] = useState<Array<{ name: string; rowCount: number }>>([]);
  const [dbSelected, setDbSelected] = useState<string>('users');
  const [dbColumns, setDbColumns] = useState<string[]>([]);
  const [dbRows, setDbRows] = useState<Array<Record<string, any>>>([]);
  const [dbExactCount, setDbExactCount] = useState<number>(0);
  const [dbLoading, setDbLoading] = useState(false);

  // Forms
  const [stForm, setStForm] = useState({ fullName: '', email: '', usn: '', departmentId: '', sectionId: '' });
  const [facForm, setFacForm] = useState({ fullName: '', email: '', employeeCode: '', departmentId: '' });
  const [subjForm, setSubjForm] = useState({ code: '', name: '', departmentId: '', semesterId: '', primaryFacultyId: '' });
  const [policyForm, setPolicyForm] = useState({
    minAttendancePct: 75,
    codeValiditySeconds: 90,
    finalWindowMinutes: 10,
    enforceFinalWindow: false,
    maxDevicesPerStudent: 1,
    requireDeviceApproval: true,
    escalateAfterConfirmedCount: 2,
    gpsEnabled: true,
    barcodeEnabled: true,
    defaultGpsRadiusMeters: 30,
    maxGpsAccuracyMeters: 30,
  });

  const loadAll = useCallback(async () => {
    try {
      const [ov, meta, logs] = await Promise.all([
        apiRequest<AdminOverview>('/api/admin/overview'),
        apiRequest<AdminMetadata>('/api/admin/metadata'),
        apiRequest<AuditEntry[]>('/api/admin/audit-logs'),
      ]);
      setOverview(ov);
      setMetadata(meta);
      setAuditLogs(logs);

      if (meta.departments[0]) {
        const dId = meta.departments[0].id;
        const sId = meta.sections.find((s) => s.departmentId === dId)?.id ?? '';
        setStForm((p) => (p.departmentId ? p : { ...p, departmentId: dId, sectionId: sId }));
        setFacForm((p) => (p.departmentId ? p : { ...p, departmentId: dId }));
        setSubjForm((p) =>
          p.departmentId
            ? p
            : {
                ...p,
                departmentId: dId,
                semesterId: meta.semesters[0]?.id ?? '',
                primaryFacultyId: meta.faculty[0]?.id ?? '',
              }
        );
      }
      if (meta.policies[0]) {
        const pol = meta.policies[0];
        setPolicyForm((p) => ({
          minAttendancePct: pol.minAttendancePct ?? p.minAttendancePct,
          codeValiditySeconds: pol.codeValiditySeconds ?? p.codeValiditySeconds,
          finalWindowMinutes: pol.finalWindowMinutes ?? p.finalWindowMinutes,
          enforceFinalWindow: pol.enforceFinalWindow ?? p.enforceFinalWindow,
          maxDevicesPerStudent: pol.maxDevicesPerStudent ?? p.maxDevicesPerStudent,
          requireDeviceApproval: pol.requireDeviceApproval ?? p.requireDeviceApproval,
          escalateAfterConfirmedCount: pol.escalateAfterConfirmedCount ?? p.escalateAfterConfirmedCount,
          gpsEnabled: pol.gpsEnabled ?? p.gpsEnabled,
          barcodeEnabled: pol.barcodeEnabled ?? p.barcodeEnabled,
          defaultGpsRadiusMeters: pol.defaultGpsRadiusMeters ?? p.defaultGpsRadiusMeters,
          maxGpsAccuracyMeters: pol.maxGpsAccuracyMeters ?? p.maxGpsAccuracyMeters,
        }));
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const loadDbTable = useCallback(async (tableName = dbSelected) => {
    if (user?.role !== 'ADMIN') return;
    setDbLoading(true);
    try {
      const res = await apiRequest<{
        tables: Array<{ name: string; rowCount: number }>;
        selectedTable: string | null;
        exactCount: number;
        columns: string[];
        rows: Array<Record<string, any>>;
      }>(`/api/admin/db-tables?table=${encodeURIComponent(tableName)}`);
      setDbTables(res.tables);
      setDbColumns(res.columns);
      setDbRows(res.rows);
      setDbExactCount(res.exactCount);
    } catch (err) {
      pushToast({
        title: 'Database Explorer Error',
        message: err instanceof ApiError ? err.message : 'Unable to load Neon tables',
        variant: 'error',
      });
    } finally {
      setDbLoading(false);
    }
  }, [dbSelected, user?.role]);

  useEffect(() => {
    if (activeTab === 'database' && user?.role === 'ADMIN') {
      loadDbTable(dbSelected);
    }
  }, [activeTab, dbSelected, user?.role, loadDbTable]);

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/students', { method: 'POST', body: JSON.stringify(stForm) });
      setStForm((p) => ({ ...p, fullName: '', email: '', usn: '' }));
      await loadAll();
      pushToast({ title: 'Student Created', message: 'Student provisioned & enrolled.', variant: 'success' });
    } catch (err) {
      pushToast({ title: 'Error', message: err instanceof ApiError ? err.message : 'Failed', variant: 'error' });
    }
  };

  const handleCreateFaculty = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/faculty', { method: 'POST', body: JSON.stringify(facForm) });
      setFacForm((p) => ({ ...p, fullName: '', email: '', employeeCode: '' }));
      await loadAll();
      pushToast({ title: 'Faculty Created', message: 'Faculty account provisioned.', variant: 'success' });
    } catch (err) {
      pushToast({ title: 'Error', message: err instanceof ApiError ? err.message : 'Failed', variant: 'error' });
    }
  };

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/subjects', { method: 'POST', body: JSON.stringify(subjForm) });
      setSubjForm((p) => ({ ...p, code: '', name: '' }));
      await loadAll();
      pushToast({ title: 'Subject Added', message: 'Subject created & students enrolled.', variant: 'success' });
    } catch (err) {
      pushToast({ title: 'Error', message: err instanceof ApiError ? err.message : 'Failed', variant: 'error' });
    }
  };

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/policies', {
        method: 'PUT',
        body: JSON.stringify({
          ...policyForm,
          departmentId: metadata?.departments[0]?.id ?? null,
        }),
      });
      await loadAll();
      pushToast({ title: 'Policy Saved', message: 'Attendance policy updated.', variant: 'success' });
    } catch (err) {
      pushToast({ title: 'Error', message: err instanceof ApiError ? err.message : 'Failed', variant: 'error' });
    }
  };

  const tabs: NavTab[] = [
    { id: 'analytics', label: 'Analytics & AI', icon: LayoutDashboard },
    {
      id: 'integrity',
      label: 'Integrity & Appeals',
      icon: ShieldAlert,
      badge: (overview?.kpis.confirmedIncidents ?? 0) + (overview?.kpis.pendingAppeals ?? 0),
    },
    ...(user?.role === 'ADMIN'
      ? [
          { id: 'manage', label: 'Campus Directory', icon: Users },
          { id: 'database', label: 'Neon DB Tables', icon: Database },
        ]
      : []),
    { id: 'gps-barcode', label: 'GPS & Barcodes', icon: MapPin },
    { id: 'policies', label: 'Policies & Audit', icon: Settings },
  ];

  return (
    <AppShell tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab}>
      <div className="space-y-5">
        <div className="liquid-glass rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="font-mono text-xs font-bold text-violet-500 uppercase">
              {user?.role === 'DEPT_ADMIN' ? `HOD • ${user.department?.code} Department` : 'Institution Governance'}
            </span>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
              {user?.role === 'DEPT_ADMIN' ? 'Department Integrity & Analytics' : 'RYMEC AttendX Admin Command'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Real-time institution attendance intelligence, anomaly governance & academic operations
            </p>
          </div>
          <button
            type="button"
            onClick={() => downloadCsv('/api/admin/export-report', 'rymec-attendx-report.csv')}
            className="neu-btn px-4 py-2.5 bg-gradient-to-r from-blue-600 to-violet-600 text-white text-xs flex items-center gap-2 shadow-lg"
          >
            <Download className="h-4 w-4" /> Export Institution CSV
          </button>
        </div>

        {loading || !overview ? (
          <div className="liquid-glass rounded-2xl p-10 text-center text-sm text-slate-500">
            Loading institution analytics...
          </div>
        ) : (
          <>
            {activeTab === 'analytics' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  <ClayMetricCard
                    label="Overall Attendance"
                    value={overview.kpis.overallAttendancePct}
                    suffix="%"
                    subtitle={`${overview.kpis.totalStudents} enrolled students`}
                    icon={Percent}
                    accent="emerald"
                  />
                  <ClayMetricCard
                    label="Faculty & Departments"
                    value={overview.kpis.totalFaculty}
                    subtitle={`Across ${overview.kpis.totalDepartments} departments`}
                    icon={Building2}
                    accent="blue"
                  />
                  <ClayMetricCard
                    label="Low Attendance Risk"
                    value={overview.kpis.lowAttendanceCount}
                    subtitle="Students below 75% threshold"
                    icon={AlertTriangle}
                    accent="amber"
                  />
                  <ClayMetricCard
                    label="Confirmed Incidents"
                    value={overview.kpis.confirmedIncidents}
                    subtitle={`${overview.kpis.pendingAppeals} pending appeals`}
                    icon={ShieldAlert}
                    accent="rose"
                  />
                </div>

                {/* Charts Row */}
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                  <div className="liquid-glass rounded-2xl p-5">
                    <h3 className="text-sm font-bold mb-4">Attendance Trend Across Sessions</h3>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={overview.attendanceTrend}>
                          <defs>
                            <linearGradient id="rateGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.45} />
                              <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.02} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                          <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
                          <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: 'rgba(15,23,42,0.92)',
                              borderColor: 'rgba(255,255,255,0.15)',
                              borderRadius: '12px',
                              color: '#f8fafc',
                            }}
                          />
                          <Area type="monotone" dataKey="rate" stroke="#3B82F6" strokeWidth={2.5} fill="url(#rateGrad)" />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="liquid-glass rounded-2xl p-5">
                    <h3 className="text-sm font-bold mb-4">Subject-Wise Attendance Analytics</h3>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={overview.subjectAnalytics}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                          <XAxis dataKey="code" stroke="#94a3b8" fontSize={11} />
                          <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: 'rgba(15,23,42,0.92)',
                              borderColor: 'rgba(255,255,255,0.15)',
                              borderRadius: '12px',
                              color: '#f8fafc',
                            }}
                          />
                          <Bar dataKey="attendancePct" fill="#8B5CF6" radius={[8, 8, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                {/* AI Insights */}
                <div>
                  <AIInsightsPanel
                    source={overview.aiInsights.source}
                    summary={overview.aiInsights.summary}
                    insights={overview.aiInsights.insights}
                  />
                </div>

                {/* Low Attendance At-Risk Students */}
                <div className="liquid-glass rounded-2xl p-5">
                  <h3 className="text-sm font-bold mb-3">Students Below 75% Attendance Threshold</h3>
                  {overview.lowAttendanceStudents.length === 0 ? (
                    <p className="text-xs text-slate-500">All students currently meet the threshold.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-200/70 dark:border-white/10 text-[11px] uppercase text-slate-500">
                            <th className="py-2 px-2">USN</th>
                            <th className="py-2 px-2">Name</th>
                            <th className="py-2 px-2">Section</th>
                            <th className="py-2 px-2">Attended</th>
                            <th className="py-2 px-2">Percentage</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/40 dark:divide-white/5">
                          {overview.lowAttendanceStudents.map((st) => (
                            <tr key={st.studentId}>
                              <td className="py-2.5 px-2 font-mono text-xs font-bold text-blue-500">{st.usn}</td>
                              <td className="py-2.5 px-2 font-semibold">{st.fullName}</td>
                              <td className="py-2.5 px-2 font-mono text-xs">{st.section}</td>
                              <td className="py-2.5 px-2 font-mono text-xs">
                                {st.present}/{st.total}
                              </td>
                              <td className="py-2.5 px-2 font-mono text-xs font-bold text-rose-500">
                                {st.percentage}%
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'integrity' && <IntegrityDisciplinaryMonitor />}

            {activeTab === 'manage' && metadata && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <form onSubmit={handleCreateStudent} className="liquid-glass rounded-2xl p-5 space-y-3">
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    <UserPlus className="h-4 w-4 text-blue-500" /> Provision Student
                  </h3>
                  <input
                    required
                    placeholder="Full Name"
                    value={stForm.fullName}
                    onChange={(e) => setStForm({ ...stForm, fullName: e.target.value })}
                    className="neu-input w-full"
                  />
                  <input
                    required
                    type="email"
                    placeholder="Email (@rymec.edu.in)"
                    value={stForm.email}
                    onChange={(e) => setStForm({ ...stForm, email: e.target.value })}
                    className="neu-input w-full"
                  />
                  <input
                    required
                    placeholder="USN (e.g. 3VC24CS099)"
                    value={stForm.usn}
                    onChange={(e) => setStForm({ ...stForm, usn: e.target.value })}
                    className="neu-input w-full font-mono uppercase"
                  />
                  <select
                    value={stForm.sectionId}
                    onChange={(e) => setStForm({ ...stForm, sectionId: e.target.value })}
                    className="neu-input w-full"
                  >
                    {metadata.sections.map((sec) => (
                      <option key={sec.id} value={sec.id}>
                        {sec.name}
                      </option>
                    ))}
                  </select>
                  <button type="submit" className="neu-btn w-full py-2.5 bg-blue-600 text-white text-xs">
                    Create Student Account
                  </button>
                </form>

                <form onSubmit={handleCreateFaculty} className="liquid-glass rounded-2xl p-5 space-y-3">
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    <Users className="h-4 w-4 text-violet-500" /> Provision Faculty
                  </h3>
                  <input
                    required
                    placeholder="Full Name"
                    value={facForm.fullName}
                    onChange={(e) => setFacForm({ ...facForm, fullName: e.target.value })}
                    className="neu-input w-full"
                  />
                  <input
                    required
                    type="email"
                    placeholder="Email (@rymec.edu.in)"
                    value={facForm.email}
                    onChange={(e) => setFacForm({ ...facForm, email: e.target.value })}
                    className="neu-input w-full"
                  />
                  <input
                    required
                    placeholder="Employee Code (e.g. RYMEC-FAC-201)"
                    value={facForm.employeeCode}
                    onChange={(e) => setFacForm({ ...facForm, employeeCode: e.target.value })}
                    className="neu-input w-full font-mono uppercase"
                  />
                  <select
                    value={facForm.departmentId}
                    onChange={(e) => setFacForm({ ...facForm, departmentId: e.target.value })}
                    className="neu-input w-full"
                  >
                    {metadata.departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.code} — {d.name}
                      </option>
                    ))}
                  </select>
                  <button type="submit" className="neu-btn w-full py-2.5 bg-violet-600 text-white text-xs">
                    Create Faculty Account
                  </button>
                </form>

                <form onSubmit={handleCreateSubject} className="liquid-glass rounded-2xl p-5 space-y-3">
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-emerald-500" /> Add Subject
                  </h3>
                  <input
                    required
                    placeholder="Subject Code (e.g. 22CS505)"
                    value={subjForm.code}
                    onChange={(e) => setSubjForm({ ...subjForm, code: e.target.value })}
                    className="neu-input w-full font-mono uppercase"
                  />
                  <input
                    required
                    placeholder="Subject Name"
                    value={subjForm.name}
                    onChange={(e) => setSubjForm({ ...subjForm, name: e.target.value })}
                    className="neu-input w-full"
                  />
                  <select
                    value={subjForm.primaryFacultyId}
                    onChange={(e) => setSubjForm({ ...subjForm, primaryFacultyId: e.target.value })}
                    className="neu-input w-full"
                  >
                    {metadata.faculty.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.user.fullName}
                      </option>
                    ))}
                  </select>
                  <button type="submit" className="neu-btn w-full py-2.5 bg-emerald-600 text-white text-xs">
                    Create & Auto-Enroll
                  </button>
                </form>
              </div>
            )}

            {activeTab === 'policies' && (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                <form onSubmit={handleSavePolicy} className="liquid-glass rounded-2xl p-5 space-y-4">
                  <h3 className="text-base font-bold">Attendance & Anti-Proxy Policy Configuration</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-slate-500">Min Attendance (%)</label>
                      <input
                        type="number"
                        value={policyForm.minAttendancePct}
                        onChange={(e) =>
                          setPolicyForm({ ...policyForm, minAttendancePct: Number(e.target.value) })
                        }
                        className="neu-input w-full mt-1 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-500">Code Validity (sec)</label>
                      <input
                        type="number"
                        value={policyForm.codeValiditySeconds}
                        onChange={(e) =>
                          setPolicyForm({ ...policyForm, codeValiditySeconds: Number(e.target.value) })
                        }
                        className="neu-input w-full mt-1 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-500">Final Window (min)</label>
                      <input
                        type="number"
                        value={policyForm.finalWindowMinutes}
                        onChange={(e) =>
                          setPolicyForm({ ...policyForm, finalWindowMinutes: Number(e.target.value) })
                        }
                        className="neu-input w-full mt-1 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-500">Max Devices / Student</label>
                      <input
                        type="number"
                        value={policyForm.maxDevicesPerStudent}
                        onChange={(e) =>
                          setPolicyForm({ ...policyForm, maxDevicesPerStudent: Number(e.target.value) })
                        }
                        className="neu-input w-full mt-1 font-mono"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-slate-500">Default GPS Radius (m)</label>
                      <input
                        type="number"
                        min={10}
                        max={500}
                        value={policyForm.defaultGpsRadiusMeters}
                        onChange={(e) =>
                          setPolicyForm({ ...policyForm, defaultGpsRadiusMeters: Number(e.target.value) })
                        }
                        className="neu-input w-full mt-1 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-500">Max GPS Accuracy (m)</label>
                      <input
                        type="number"
                        min={5}
                        max={200}
                        value={policyForm.maxGpsAccuracyMeters}
                        onChange={(e) =>
                          setPolicyForm({ ...policyForm, maxGpsAccuracyMeters: Number(e.target.value) })
                        }
                        className="neu-input w-full mt-1 font-mono"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-4 text-xs">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={policyForm.gpsEnabled}
                        onChange={(e) =>
                          setPolicyForm({ ...policyForm, gpsEnabled: e.target.checked })
                        }
                      />
                      Enable GPS Geofence Attendance
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={policyForm.barcodeEnabled}
                        onChange={(e) =>
                          setPolicyForm({ ...policyForm, barcodeEnabled: e.target.checked })
                        }
                      />
                      Enable College ID Barcode Attendance
                    </label>
                  </div>
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={policyForm.enforceFinalWindow}
                      onChange={(e) =>
                        setPolicyForm({ ...policyForm, enforceFinalWindow: e.target.checked })
                      }
                    />
                    Strictly enforce final 10-minute window before generating dynamic codes
                  </label>
                  <button type="submit" className="neu-btn px-5 py-2.5 bg-blue-600 text-white text-xs">
                    Save Policy Settings
                  </button>
                </form>

                <div className="liquid-glass rounded-2xl p-5">
                  <h3 className="text-base font-bold flex items-center gap-2 mb-3">
                    <FileText className="h-4 w-4 text-cyan-500" /> Recent Security Audit Logs
                  </h3>
                  <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                    {auditLogs.slice(0, 20).map((l) => (
                      <div
                        key={l.id}
                        className="rounded-xl p-2.5 bg-slate-900/5 dark:bg-white/5 border border-slate-200/50 dark:border-white/5 text-xs flex items-center justify-between gap-2"
                      >
                        <div>
                          <span className="font-mono font-bold text-blue-500">{l.action}</span>
                          <span className="text-slate-500 ml-2">{l.entityType}</span>
                          <p className="text-[11px] text-slate-400">
                            {l.user?.email || 'system'} • {l.ipAddress || 'internal'}
                          </p>
                        </div>
                        <span className="font-mono text-[10px] text-slate-400">
                          {new Date(l.createdAt).toLocaleTimeString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'gps-barcode' && (
              <GpsAndBarcodeAdminPanel
                isSuperAdmin={user?.role === 'ADMIN'}
                onChanged={loadAll}
              />
            )}

            {activeTab === 'database' && user?.role === 'ADMIN' && (
              <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-5">
                <div className="liquid-glass rounded-2xl p-4 space-y-2 h-fit">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200/70 dark:border-white/10">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <Database className="h-3.5 w-3.5 text-emerald-500" /> Neon Tables ({dbTables.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => loadDbTable(dbSelected)}
                      className="p-1.5 rounded-lg hover:bg-slate-900/5 dark:hover:bg-white/10 text-blue-500"
                      title="Refresh tables"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${dbLoading ? 'animate-spin' : ''}`} />
                    </button>
                  </div>
                  <div className="space-y-1 max-h-[480px] overflow-y-auto pr-1">
                    {dbTables.map((t) => (
                      <button
                        key={t.name}
                        type="button"
                        onClick={() => setDbSelected(t.name)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-mono transition-colors ${
                          dbSelected === t.name
                            ? 'bg-blue-600 text-white font-bold'
                            : 'hover:bg-slate-900/5 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <span className="truncate">{t.name}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] ${
                            dbSelected === t.name ? 'bg-white/20 text-white' : 'bg-slate-500/15 text-slate-500'
                          }`}
                        >
                          {t.rowCount}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="liquid-glass rounded-2xl p-5 space-y-3 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold font-mono text-slate-900 dark:text-white">
                        public.{dbSelected}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Live Neon PostgreSQL table preview • {dbExactCount} total row{dbExactCount === 1 ? '' : 's'} (showing up to 50)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => loadDbTable(dbSelected)}
                      disabled={dbLoading}
                      className="neu-btn px-3.5 py-2 text-xs bg-blue-600 text-white flex items-center gap-1.5"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${dbLoading ? 'animate-spin' : ''}`} /> Refresh
                    </button>
                  </div>

                  {dbLoading ? (
                    <div className="py-12 text-center text-xs text-slate-500">Loading Neon table rows...</div>
                  ) : dbRows.length === 0 ? (
                    <div className="py-12 text-center text-xs text-slate-500 border border-dashed border-slate-300/60 dark:border-white/10 rounded-xl">
                      Table <span className="font-mono font-bold">{dbSelected}</span> currently has 0 rows.
                    </div>
                  ) : (
                    <div className="overflow-x-auto max-h-[500px] border border-slate-200/60 dark:border-white/10 rounded-xl">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="sticky top-0 bg-slate-100 dark:bg-slate-900/95 border-b border-slate-200 dark:border-white/10">
                          <tr>
                            {dbColumns.map((col) => (
                              <th key={col} className="py-2.5 px-3 font-mono font-bold text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                {col}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
                          {dbRows.map((row, idx) => (
                            <tr key={idx} className="hover:bg-slate-900/5 dark:hover:bg-white/5">
                              {dbColumns.map((col) => (
                                <td key={col} className="py-2 px-3 font-mono text-[11px] text-slate-700 dark:text-slate-300 whitespace-nowrap max-w-[260px] truncate">
                                  {row[col] === null || row[col] === undefined ? (
                                    <span className="text-slate-400 italic">null</span>
                                  ) : (
                                    String(row[col])
                                  )}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
