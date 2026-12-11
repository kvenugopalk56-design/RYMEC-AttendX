import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  Users,
  CheckCircle2,
  AlertTriangle,
  TrendingUp,
  User as UserIcon,
  X,
  Mail,
  Phone,
  Smartphone,
  ScanBarcode,
  Home,
} from 'lucide-react';
import { apiRequest, ApiError } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { ClayMetricCard } from '../ui/ClayMetricCard';
import { StatusChip } from '../ui/StatusChip';

interface SubjectPerformance {
  code: string;
  name: string;
  minRequiredPct: number;
  present: number;
  absent?: number;
  total: number;
  percentage: number;
  atRisk: boolean;
}

interface StudentPerformanceRow {
  studentId: string;
  usn: string;
  fullName: string;
  email: string;
  phone?: string | null;
  avatarUrl?: string | null;
  isActive: boolean;
  branch: string;
  departmentName?: string;
  semesterNumber: number;
  semesterLabel: string;
  sectionName: string;
  sectionLetter: string;
  batchYear: number;
  accommodation: string;
  barcodeToken?: string | null;
  parentEmail?: string | null;
  parentPhone?: string | null;
  activeDevicesCount: number;
  totalClasses: number;
  presentClasses: number;
  absentClasses: number;
  percentage: number;
  performanceTier: 'EXCELLENT' | 'ON_TRACK' | 'AT_RISK' | 'NO_CLASSES';
  subjects: SubjectPerformance[];
}

interface PerformancePayload {
  summary: {
    totalStudents: number;
    excellentCount: number;
    onTrackCount: number;
    atRiskCount: number;
  };
  students: StudentPerformanceRow[];
}

const BRANCHES = ['ALL', 'CSE', 'ISE', 'DS', 'CYBER', 'ECE', 'EEE', 'MECH', 'CIVIL'];
const SEMESTERS = ['ALL', '1', '2', '3', '4', '5', '6', '7', '8'];
const SECTIONS = ['ALL', 'A', 'B', 'C', 'D'];

export function StudentPerformanceView() {
  const { pushToast } = useAuth();
  const [data, setData] = useState<PerformancePayload | null>(null);
  const [loading, setLoading] = useState(true);

  const [branch, setBranch] = useState('ALL');
  const [semester, setSemester] = useState('ALL');
  const [section, setSection] = useState('ALL');
  const [tierFilter, setTierFilter] = useState<'ALL' | 'EXCELLENT' | 'ON_TRACK' | 'AT_RISK'>('ALL');
  const [sortBy, setSortBy] = useState<'PCT_DESC' | 'PCT_ASC' | 'USN'>('PCT_DESC');
  const [search, setSearch] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<StudentPerformanceRow | null>(null);

  const loadPerformance = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (branch !== 'ALL') params.set('branch', branch);
      if (semester !== 'ALL') params.set('semester', semester);
      if (section !== 'ALL') params.set('section', section);
      const res = await apiRequest<PerformancePayload>(
        `/api/sessions/student-performance?${params.toString()}`
      );
      setData(res);
    } catch (err) {
      pushToast({
        title: 'Failed to load student performance',
        message: err instanceof ApiError ? err.message : 'Server error',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [branch, semester, section]);

  useEffect(() => {
    loadPerformance();
  }, [loadPerformance]);

  const visibleStudents = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    const list = data.students.filter((st) => {
      if (tierFilter !== 'ALL' && st.performanceTier !== tierFilter) return false;
      if (q && !st.usn.toLowerCase().includes(q) && !st.fullName.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'PCT_DESC') return b.percentage - a.percentage || a.usn.localeCompare(b.usn);
      if (sortBy === 'PCT_ASC') return a.percentage - b.percentage || a.usn.localeCompare(b.usn);
      return a.usn.localeCompare(b.usn);
    });
  }, [data, tierFilter, search, sortBy]);

  const atRiskSubjects = selectedStudent
    ? selectedStudent.subjects.filter((s) => s.total > 0 && s.atRisk)
    : [];
  const wellPerformingSubjects = selectedStudent
    ? selectedStudent.subjects.filter((s) => s.total > 0 && !s.atRisk)
    : [];
  const pendingSubjects = selectedStudent
    ? selectedStudent.subjects.filter((s) => s.total === 0)
    : [];

  return (
    <div className="space-y-5">
      {/* Branch -> Semester -> Section Hierarchical Navigator */}
      <div className="liquid-glass rounded-xl p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[#111827] dark:text-[#eef0f5]">
            Student attendance performance
          </h2>
          <p className="text-xs text-[#6b7487] dark:text-[#7a8296] mt-0.5">
            Select Branch, Semester, and Section to inspect student profiles, subjects at risk, and well-performing subjects
          </p>
        </div>

        {/* Step 1: Branch */}
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-[#4b5565] dark:text-[#a3a9b8]">Branch</span>
          <div className="flex flex-wrap gap-1.5">
            {BRANCHES.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBranch(b)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-colors ${
                  branch === b
                    ? 'bg-[#2563EB] text-white font-medium'
                    : 'bg-[#eceff4] dark:bg-[#1a1e28] text-[#4b5565] dark:text-[#a3a9b8] border border-[#111827]/10 dark:border-white/10 hover:text-[#111827] dark:hover:text-[#eef0f5]'
                }`}
              >
                {b === 'ALL' ? 'All branches' : b}
              </button>
            ))}
          </div>
        </div>

        {/* Step 2 & 3: Semester + Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1 border-t border-[#111827]/10 dark:border-white/10">
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-[#4b5565] dark:text-[#a3a9b8]">Semester</span>
            <div className="flex flex-wrap gap-1.5">
              {SEMESTERS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSemester(s)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-mono transition-colors ${
                    semester === s
                      ? 'bg-[#2563EB] text-white font-medium'
                      : 'bg-[#eceff4] dark:bg-[#1a1e28] text-[#4b5565] dark:text-[#a3a9b8] border border-[#111827]/10 dark:border-white/10'
                  }`}
                >
                  {s === 'ALL' ? 'All sems' : `Sem ${s}`}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-[#4b5565] dark:text-[#a3a9b8]">Section</span>
            <div className="flex flex-wrap gap-1.5">
              {SECTIONS.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setSection(sec)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-colors ${
                    section === sec
                      ? 'bg-[#2563EB] text-white font-medium'
                      : 'bg-[#eceff4] dark:bg-[#1a1e28] text-[#4b5565] dark:text-[#a3a9b8] border border-[#111827]/10 dark:border-white/10'
                  }`}
                >
                  {sec === 'ALL' ? 'All sections' : `Sec ${sec}`}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Summary Strip */}
      {data && (
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
          <ClayMetricCard
            label="Students in scope"
            value={data.summary.totalStudents}
            icon={Users}
          />
          <ClayMetricCard
            label="Excellent (≥ 85%)"
            value={data.summary.excellentCount}
            icon={TrendingUp}
          />
          <ClayMetricCard
            label="On track (75–84%)"
            value={data.summary.onTrackCount}
            icon={CheckCircle2}
          />
          <ClayMetricCard
            label="At risk (< 75%)"
            value={data.summary.atRiskCount}
            icon={AlertTriangle}
          />
        </div>
      )}

      {/* Performance Ledger Table */}
      <div className="liquid-glass rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-[#6b7487] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search USN or name"
                className="neu-input pl-8 py-1.5 text-xs w-52"
              />
            </div>

            <select
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value as typeof tierFilter)}
              className="neu-input py-1.5 px-2.5 text-xs"
            >
              <option value="ALL">All performance tiers</option>
              <option value="EXCELLENT">Excellent (≥ 85%)</option>
              <option value="ON_TRACK">On track (75–84%)</option>
              <option value="AT_RISK">At risk (&lt; 75%)</option>
            </select>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-[#6b7487] dark:text-[#7a8296]">Sort</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="neu-input py-1.5 px-2.5 text-xs"
            >
              <option value="PCT_DESC">Highest attendance %</option>
              <option value="PCT_ASC">Lowest attendance %</option>
              <option value="USN">USN (A–Z)</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs text-[#6b7487]">
            Loading student attendance performance...
          </div>
        ) : visibleStudents.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#6b7487] border border-dashed border-[#111827]/15 dark:border-white/10 rounded-lg">
            No students match this Branch, Semester, Section, and performance filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#111827]/10 dark:border-white/10 text-[#6b7487] dark:text-[#7a8296]">
                  <th className="py-2.5 pr-3 font-medium">USN</th>
                  <th className="py-2.5 px-3 font-medium">Student</th>
                  <th className="py-2.5 px-3 font-medium">Branch / Sem / Sec</th>
                  <th className="py-2.5 px-3 font-medium text-right">Present / Total</th>
                  <th className="py-2.5 px-3 font-medium">Attendance</th>
                  <th className="py-2.5 px-3 font-medium">Performance</th>
                  <th className="py-2.5 px-3 font-medium text-right">At-risk subjects</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#111827]/5 dark:divide-white/5">
                {visibleStudents.map((st) => {
                  const riskCount = st.subjects.filter((s) => s.total > 0 && s.atRisk).length;
                  return (
                    <tr
                      key={st.studentId}
                      className="hover:bg-[#111827]/[0.02] dark:hover:bg-white/[0.02]"
                    >
                      <td className="py-3 pr-3 font-mono font-medium text-[#2563EB] dark:text-[#3B82F6]">
                        {st.usn}
                      </td>
                      <td className="py-3 px-3 font-medium text-[#111827] dark:text-[#eef0f5]">
                        <div className="flex items-center gap-2.5">
                          {st.avatarUrl ? (
                            <img
                              src={st.avatarUrl}
                              alt={st.fullName}
                              className="h-7 w-7 rounded-md object-cover border border-[#111827]/10 dark:border-white/10 shrink-0"
                            />
                          ) : (
                            <div className="h-7 w-7 rounded-md bg-[#eceff4] dark:bg-[#1a1e28] border border-[#111827]/10 dark:border-white/10 flex items-center justify-center text-[11px] font-medium text-[#4b5565] dark:text-[#a3a9b8] shrink-0">
                              {st.fullName.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <span>{st.fullName}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[#4b5565] dark:text-[#a3a9b8]">
                        {st.branch} • Sem {st.semesterNumber} • Sec {st.sectionLetter}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-right text-[#111827] dark:text-[#eef0f5]">
                        {st.presentClasses} / {st.totalClasses}
                      </td>
                      <td className="py-3 px-3 min-w-[140px]">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 rounded-full bg-[#eceff4] dark:bg-[#1a1e28] overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                st.percentage >= 85
                                  ? 'bg-[#16a34a] dark:bg-[#4cc38a]'
                                  : st.percentage >= 75
                                    ? 'bg-[#2563EB]'
                                    : 'bg-[#dc2626] dark:bg-[#e5484d]'
                              }`}
                              style={{ width: `${Math.min(100, st.percentage)}%` }}
                            />
                          </div>
                          <span className="font-mono tabular-nums font-medium w-11 text-right">
                            {st.percentage}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <StatusChip status={st.performanceTier} />
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-right">
                        {riskCount > 0 ? (
                          <span className="text-[#dc2626] dark:text-[#e5484d] font-medium">
                            {riskCount}
                          </span>
                        ) : (
                          <span className="text-[#6b7487]">0</span>
                        )}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedStudent(st)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] dark:text-[#3B82F6] hover:underline"
                        >
                          <UserIcon className="h-3.5 w-3.5" strokeWidth={1.5} /> View profile
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Complete Student Profile & Subject Performance Modal */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="liquid-glass-elevated rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            {/* Header with Profile Photo */}
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#111827]/10 dark:border-white/10">
              <div className="flex items-start gap-3.5">
                {selectedStudent.avatarUrl ? (
                  <img
                    src={selectedStudent.avatarUrl}
                    alt={selectedStudent.fullName}
                    className="h-14 w-14 rounded-lg object-cover border border-[#111827]/15 dark:border-white/15 shrink-0"
                  />
                ) : (
                  <div className="h-14 w-14 rounded-lg bg-[#eceff4] dark:bg-[#1a1e28] border border-[#111827]/10 dark:border-white/10 flex items-center justify-center text-lg font-semibold text-[#4b5565] dark:text-[#a3a9b8] shrink-0">
                    {selectedStudent.fullName
                      .split(' ')
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((p) => p[0]?.toUpperCase())
                      .join('')}
                  </div>
                )}
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-medium px-2 py-0.5 rounded bg-[#eceff4] dark:bg-[#1a1e28] text-[#2563EB] dark:text-[#3B82F6] border border-[#111827]/10 dark:border-white/10">
                      {selectedStudent.usn}
                    </span>
                    <StatusChip status={selectedStudent.performanceTier} />
                    <StatusChip status={selectedStudent.isActive ? 'ACTIVE' : 'INACTIVE'} />
                  </div>
                  <h3 className="text-lg font-semibold text-[#111827] dark:text-[#eef0f5] mt-1.5">
                    {selectedStudent.fullName}
                  </h3>
                  <p className="text-xs text-[#6b7487] dark:text-[#7a8296]">
                    {selectedStudent.departmentName || selectedStudent.branch} • {selectedStudent.semesterLabel} • Section {selectedStudent.sectionName} (Batch {selectedStudent.batchYear})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                aria-label="Close student profile"
                className="p-1.5 rounded-lg hover:bg-[#111827]/5 dark:hover:bg-white/10 text-[#6b7487]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Complete Student Profile Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg p-3 bg-[#f5f7fa] dark:bg-[#0b0d14] border border-[#111827]/10 dark:border-white/10 space-y-1.5">
                <div className="flex items-center gap-2 text-[#4b5565] dark:text-[#a3a9b8]">
                  <Mail className="h-3.5 w-3.5 text-[#6b7487]" strokeWidth={1.5} />
                  <span>{selectedStudent.email}</span>
                </div>
                <div className="flex items-center gap-2 text-[#4b5565] dark:text-[#a3a9b8]">
                  <Phone className="h-3.5 w-3.5 text-[#6b7487]" strokeWidth={1.5} />
                  <span>{selectedStudent.phone || 'Phone not provided'}</span>
                </div>
                <div className="flex items-center gap-2 text-[#4b5565] dark:text-[#a3a9b8]">
                  <Home className="h-3.5 w-3.5 text-[#6b7487]" strokeWidth={1.5} />
                  <span>{selectedStudent.accommodation}</span>
                </div>
              </div>

              <div className="rounded-lg p-3 bg-[#f5f7fa] dark:bg-[#0b0d14] border border-[#111827]/10 dark:border-white/10 space-y-1.5">
                <div className="flex items-center justify-between text-[#4b5565] dark:text-[#a3a9b8]">
                  <span className="flex items-center gap-1.5">
                    <ScanBarcode className="h-3.5 w-3.5 text-[#6b7487]" strokeWidth={1.5} />
                    College ID barcode
                  </span>
                  <span className="font-mono text-[#111827] dark:text-[#eef0f5]">
                    {selectedStudent.barcodeToken || 'Unregistered'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#4b5565] dark:text-[#a3a9b8]">
                  <span className="flex items-center gap-1.5">
                    <Smartphone className="h-3.5 w-3.5 text-[#6b7487]" strokeWidth={1.5} />
                    Active devices
                  </span>
                  <span className="font-mono tabular-nums text-[#111827] dark:text-[#eef0f5]">
                    {selectedStudent.activeDevicesCount}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#4b5565] dark:text-[#a3a9b8]">
                  <span>Overall attendance</span>
                  <span className="font-mono tabular-nums font-medium text-[#111827] dark:text-[#eef0f5]">
                    {selectedStudent.percentage}% ({selectedStudent.presentClasses}/{selectedStudent.totalClasses})
                  </span>
                </div>
              </div>
            </div>

            {(selectedStudent.parentEmail || selectedStudent.parentPhone) && (
              <div className="rounded-lg px-3 py-2 bg-[#f5f7fa] dark:bg-[#0b0d14] border border-[#111827]/10 dark:border-white/10 text-xs text-[#6b7487] flex flex-wrap gap-4">
                <span>Guardian contact:</span>
                {selectedStudent.parentEmail && <span className="font-mono">{selectedStudent.parentEmail}</span>}
                {selectedStudent.parentPhone && <span className="font-mono">{selectedStudent.parentPhone}</span>}
              </div>
            )}

            {/* Subjects at Risk */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-[#dc2626] dark:text-[#e5484d] flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Subjects at risk ({atRiskSubjects.length})
                </h4>
              </div>
              {atRiskSubjects.length === 0 ? (
                <div className="rounded-lg p-3 bg-[#f5f7fa] dark:bg-[#0b0d14] border border-[#111827]/10 dark:border-white/10 text-xs text-[#6b7487]">
                  No subjects below the required attendance threshold.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {atRiskSubjects.map((sub) => (
                    <div
                      key={sub.code}
                      className="rounded-lg p-3 bg-red-500/5 border border-red-500/25 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <span className="font-mono text-[11px] font-medium text-[#dc2626] dark:text-[#e5484d]">
                          {sub.code}
                        </span>
                        <p className="text-xs font-medium text-[#111827] dark:text-[#eef0f5] truncate">
                          {sub.name}
                        </p>
                        <p className="text-[11px] text-[#6b7487]">
                          Required: {sub.minRequiredPct}%
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono tabular-nums text-sm font-semibold text-[#dc2626] dark:text-[#e5484d]">
                          {sub.percentage}%
                        </p>
                        <p className="font-mono tabular-nums text-[11px] text-[#6b7487]">
                          {sub.present}/{sub.total}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Well-Performing Subjects */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-[#16a34a] dark:text-[#4cc38a] flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                Well-performing subjects ({wellPerformingSubjects.length})
              </h4>
              {wellPerformingSubjects.length === 0 ? (
                <div className="rounded-lg p-3 bg-[#f5f7fa] dark:bg-[#0b0d14] border border-[#111827]/10 dark:border-white/10 text-xs text-[#6b7487]">
                  No attended subjects above threshold recorded yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {wellPerformingSubjects.map((sub) => (
                    <div
                      key={sub.code}
                      className="rounded-lg p-3 bg-emerald-500/5 border border-emerald-500/20 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <span className="font-mono text-[11px] font-medium text-[#16a34a] dark:text-[#4cc38a]">
                          {sub.code}
                        </span>
                        <p className="text-xs font-medium text-[#111827] dark:text-[#eef0f5] truncate">
                          {sub.name}
                        </p>
                        <p className="text-[11px] text-[#6b7487]">
                          Target: {sub.minRequiredPct}%
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono tabular-nums text-sm font-semibold text-[#16a34a] dark:text-[#4cc38a]">
                          {sub.percentage}%
                        </p>
                        <p className="font-mono tabular-nums text-[11px] text-[#6b7487]">
                          {sub.present}/{sub.total}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* All Subjects Detailed Table with Percentages */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-[#111827] dark:text-[#eef0f5]">
                Subject-wise attendance details ({selectedStudent.subjects.length})
              </h4>
              {selectedStudent.subjects.length === 0 ? (
                <div className="rounded-lg p-3 bg-[#f5f7fa] dark:bg-[#0b0d14] border border-[#111827]/10 dark:border-white/10 text-xs text-[#6b7487]">
                  No enrolled subjects found for this student.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-[#111827]/10 dark:border-white/10">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#f5f7fa] dark:bg-[#0b0d14] border-b border-[#111827]/10 dark:border-white/10 text-[#6b7487] dark:text-[#7a8296]">
                        <th className="py-2 px-3 font-medium">Subject</th>
                        <th className="py-2 px-2 font-medium text-right">Present</th>
                        <th className="py-2 px-2 font-medium text-right">Absent</th>
                        <th className="py-2 px-2 font-medium text-right">Total</th>
                        <th className="py-2 px-3 font-medium text-right">Percentage</th>
                        <th className="py-2 px-3 font-medium text-right">Standing</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#111827]/5 dark:divide-white/5">
                      {selectedStudent.subjects.map((sub) => {
                        const absentCount = sub.absent ?? Math.max(0, sub.total - sub.present);
                        return (
                          <tr key={sub.code}>
                            <td className="py-2 px-3">
                              <span className="font-mono text-[11px] font-medium text-[#2563EB] mr-1.5">
                                {sub.code}
                              </span>
                              <span className="text-[#111827] dark:text-[#eef0f5]">{sub.name}</span>
                            </td>
                            <td className="py-2 px-2 font-mono tabular-nums text-right">
                              {sub.present}
                            </td>
                            <td className="py-2 px-2 font-mono tabular-nums text-right">
                              {absentCount}
                            </td>
                            <td className="py-2 px-2 font-mono tabular-nums text-right">
                              {sub.total}
                            </td>
                            <td
                              className={`py-2 px-3 font-mono tabular-nums font-semibold text-right ${
                                sub.total === 0
                                  ? 'text-[#6b7487]'
                                  : sub.atRisk
                                    ? 'text-[#dc2626] dark:text-[#e5484d]'
                                    : 'text-[#16a34a] dark:text-[#4cc38a]'
                              }`}
                            >
                              {sub.total === 0 ? '—' : `${sub.percentage}%`}
                            </td>
                            <td className="py-2 px-3 text-right">
                              <StatusChip
                                status={
                                  sub.total === 0
                                    ? 'NO_CLASSES'
                                    : sub.atRisk
                                      ? 'AT_RISK'
                                      : sub.percentage >= 85
                                        ? 'EXCELLENT'
                                        : 'ON_TRACK'
                                }
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Enrolled Subjects with No Classes Held Yet */}
            {pendingSubjects.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-medium text-[#6b7487] dark:text-[#7a8296]">
                  Enrolled subjects with no classes recorded yet ({pendingSubjects.length})
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {pendingSubjects.map((sub) => (
                    <span
                      key={sub.code}
                      className="px-2 py-1 rounded-md text-[11px] font-mono bg-[#eceff4] dark:bg-[#1a1e28] text-[#4b5565] dark:text-[#a3a9b8] border border-[#111827]/10 dark:border-white/10"
                    >
                      {sub.code} — {sub.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
