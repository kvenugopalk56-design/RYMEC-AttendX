# RYMEC AttendX — REST & Socket.IO API Reference

Base URL: `http://localhost:4000/api`
Auth Header: `Authorization: Bearer <JWT>`

## Authentication & Devices
- `POST /auth/login` — Authenticate user (`email`, `password`). Returns `{ token, user }`.
- `GET /auth/me` — Current user profile + student/faculty metadata.
- `POST /auth/register-device` — Register or request replacement student device.

## Class Sessions & Dynamic 6-Character Attendance
- `GET /sessions` — Role-scoped sessions (never exposes code hashes or active plaintext codes to students).
- `POST /sessions` *(FACULTY, ADMIN)* — Create & start a live class session.
- `POST /sessions/:id/start` *(FACULTY, ADMIN)* — Mark scheduled session `ACTIVE`.
- `POST /sessions/:id/generate-code` *(FACULTY, ADMIN)* — Generates cryptographic 6-char `A-Z0-9` code valid for 90 seconds, stored as HMAC-SHA256 hash.
- `POST /sessions/:id/entry-scan` — Log supporting classroom barcode, QR, Wi-Fi, or BLE check-in evidence.
- `POST /sessions/:id/submit-code` *(STUDENT)* — Rate-limited code submission; creates `PENDING` request only (never auto-marks `PRESENT`). Runs ML/rules anomaly evaluation.
- `GET /sessions/:id/approval-center` *(FACULTY, DEPT_ADMIN, ADMIN)* — Complete enrolled student roster, submission signals, prior subject incidents, proxy alerts, and live summary metrics.
- `POST /sessions/:id/review` *(FACULTY, ADMIN)* — Approve (`PRESENT`) or Reject (`ABSENT` + incident record with reason) individual student.
- `POST /sessions/:id/bulk-review` *(FACULTY, ADMIN)* — Atomic bulk approve/reject for selected student IDs.
- `POST /sessions/:id/finalize` *(FACULTY, ADMIN)* — Marks non-submitters `ABSENT` (unless excused) and closes session.
- `GET /sessions/:id/export` *(FACULTY, DEPT_ADMIN, ADMIN)* — Download CSV attendance report.

## Student Portal
- `GET /student/dashboard` — Profile, summary, subject breakdown, calendar entries, timetable, active sessions, incidents, appeals.
- `POST /student/simulator` — Smart Attendance Simulator (`attendNext`, `missNext`, `targetPct`).
- `POST /student/appeals` — Submit appeal for an `AttendanceIncident`.

## Integrity, Proxy Monitoring & Appeals
- `GET /integrity/alerts` — List `ProxyAlert` records.
- `POST /integrity/alerts/:id/resolve` — Resolve alert with notes.
- `GET /integrity/incidents` — List `AttendanceIncident` records.
- `PATCH /integrity/incidents/:id` — Escalate/confirm/dismiss incident (`SUSPECTED_PROXY`, `CONFIRMED_PROXY`, `DISMISSED`).
- `GET /integrity/appeals` — List student appeals.
- `PATCH /integrity/appeals/:id` — Approve or deny appeal (approval restores `PRESENT` record).

## Admin & Department Governance
- `GET /admin/overview` — Institution KPIs, daily trend, subject & department analytics, low-attendance students, explainable AI insights.
- `GET /admin/metadata` — Departments, semesters, sections, subjects, faculty, students, timetables, policies.
- `POST /admin/students` / `faculty` / `subjects` / `timetables` / `departments` *(ADMIN)*.
- `PUT /admin/policies` *(ADMIN, DEPT_ADMIN)* — Update attendance & anti-proxy policy thresholds.
- `GET /admin/audit-logs` *(ADMIN, DEPT_ADMIN)* — Security audit trail.
- `GET /admin/export-report` *(ADMIN, DEPT_ADMIN)* — Institution summary CSV export.

## Real-Time Socket.IO Events
- `session:started`, `session:code_rotated`, `session:submission_new`, `session:student_reviewed`, `session:finalized`, `alert:proxy_created`, `notification:new`, `terminal:event`.
