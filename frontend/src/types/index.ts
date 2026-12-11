export type RoleName = 'ADMIN' | 'FACULTY' | 'STUDENT' | 'DEPT_ADMIN';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  avatarUrl?: string | null;
  role: RoleName;
  department?: { id: string; code: string; name: string } | null;
  student?: {
    id: string;
    usn: string;
    accommodation?: string | null;
    barcodeToken?: string | null;
    section?: { id: string; name: string; semester?: { id: string; label: string } };
    devices?: Array<{ id: string; deviceFingerprint: string; deviceLabel: string; status: string }>;
  } | null;
  faculty?: {
    id: string;
    employeeCode: string;
    designation: string;
  } | null;
}

export type AttendanceMethodType = 'DYNAMIC_CODE' | 'GPS' | 'BARCODE_SCAN';

export interface ClassroomItem {
  id: string;
  name: string;
  building: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  isActive: boolean;
}

export interface ClassSessionItem {
  id: string;
  subjectId: string;
  facultyId: string;
  sectionId: string;
  classroomId?: string | null;
  sessionDate: string;
  scheduledStart: string;
  scheduledEnd: string;
  room: string;
  topic?: string | null;
  status: 'SCHEDULED' | 'ACTIVE' | 'VERIFICATION_OPEN' | 'FINALIZED' | 'CANCELLED';
  attendanceMethod?: AttendanceMethodType;
  barcodeRequired: boolean;
  wifiSsidExpected?: string | null;
  gpsLatitude?: number | null;
  gpsLongitude?: number | null;
  gpsRadiusMeters?: number | null;
  maxGpsAccuracyMeters?: number | null;
  classroom?: { id: string; name: string; building: string; radiusMeters: number } | null;
  hasActiveCode?: boolean;
  activeCodeMeta?: { id: string; issuedAt: string; expiresAt: string; usageCount: number } | null;
  subject: { id: string; code: string; name: string; credits?: number };
  section: { id: string; name: string };
  faculty?: { user: { fullName: string; email?: string } };
  _count?: { requests: number; records: number; proxyAlerts: number };
}

export interface RosterStudentRow {
  studentId: string;
  usn: string;
  fullName: string;
  email: string;
  barcodeToken?: string | null;
  registeredDevicesCount: number;
  submission: {
    id: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    submittedAt: string;
    deviceVerified: boolean;
    entryBarcodeOk: boolean;
    networkVerified: boolean;
    ipAddress?: string | null;
    subnetPrefix?: string | null;
    riskScore: number;
    riskReasons?: string[] | null;
    rejectionReason?: string | null;
  } | null;
  finalRecord: {
    id: string;
    status: 'PRESENT' | 'ABSENT' | 'EXCUSED';
    method?: string;
    markedAt: string;
    remarks?: string | null;
    verificationMeta?: Record<string, unknown> | null;
  } | null;
  latestGpsLog?: {
    id: string;
    outcome: string;
    createdAt: string;
    details?: Record<string, unknown> | null;
  } | null;
  entryLogs: Array<{ id: string; method: string; recordedAt: string; wifiSsid?: string | null }>;
  alerts: ProxyAlertItem[];
  priorConfirmedIncidents: number;
  requiresEnhancedVerification: boolean;
  displayStatus: 'APPROVED' | 'REJECTED' | 'PENDING' | 'ABSENT' | 'NOT_SUBMITTED';
}

export interface ProxyAlertItem {
  id: string;
  sessionId: string;
  studentId: string;
  alertType: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  confidenceScore: number;
  title: string;
  explanation: string;
  evidence?: Record<string, unknown> | null;
  mlSource: string;
  isResolved: boolean;
  resolutionNotes?: string | null;
  createdAt: string;
  student?: { usn: string; user: { fullName: string } };
  session?: { subject: { code: string; name: string }; section: { name: string } };
}

export interface IncidentItem {
  id: string;
  sessionId: string;
  studentId: string;
  subjectId: string;
  status: 'REJECTED_REQUEST' | 'SUSPECTED_PROXY' | 'CONFIRMED_PROXY' | 'DISMISSED';
  escalationLevel: 'NONE' | 'WARNING' | 'DEPT_NOTIFICATION' | 'ADMIN_REVIEW';
  reason: string;
  facultyNotes?: string | null;
  createdAt: string;
  student?: { usn: string; user: { fullName: string }; section?: { name: string } };
  subject?: { code: string; name: string };
  session?: { sessionDate: string; topic?: string | null; room?: string };
  appeals?: AppealItem[];
}

export interface AppealItem {
  id: string;
  incidentId: string;
  studentId: string;
  statement: string;
  supportingNote?: string | null;
  status: 'PENDING' | 'UNDER_REVIEW' | 'APPROVED' | 'DENIED';
  decisionNotes?: string | null;
  createdAt: string;
  reviewedAt?: string | null;
  student?: { usn: string; user: { fullName: string } };
  incident?: { subject?: { code: string; name: string }; session?: { sessionDate: string; topic?: string | null } };
}

export interface NotificationItem {
  id: string;
  category: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface TerminalEntry {
  id: string;
  level: 'INFO' | 'WARN' | 'ALERT' | 'OK';
  source: string;
  message: string;
  timestamp: string;
}
