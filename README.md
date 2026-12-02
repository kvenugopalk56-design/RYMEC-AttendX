# 🎓 RYMEC AttendX
### Smart Campus Attendance, VTU 2022 Curriculum & Academic Integrity Platform
**Rao Bahadur Y. Mahabaleswarappa Engineering College (RYMEC), Ballari**

[![Live Site](https://img.shields.io/badge/Live-rymec--attendx--frontend.vercel.app-000000?logo=vercel)](https://rymec-attendx-frontend.vercel.app)
[![GitHub Repository](https://img.shields.io/badge/GitHub-RYMEC--AttendX-181717?logo=github)](https://github.com/kvenugopalk56-design/RYMEC-AttendX)
[![Database](https://img.shields.io/badge/Database-Neon%20Serverless%20Postgres-00E599?logo=postgresql)](https://neon.tech)
[![Design](https://img.shields.io/badge/UI%2FUX-Liquid%20Glass%20%2B%20Claymorphism-8B5CF6)](https://tailwindcss.com)

---

## 🌐 Live Production & Infrastructure

- **Live Web App & API:** [https://rymec-attendx-frontend.vercel.app](https://rymec-attendx-frontend.vercel.app)
- **Hosting & Serverless Compute:** Vercel (`api/index.ts` Express Serverless Functions + Vite React 18 SPA)
- **Database Engine:** Neon Serverless PostgreSQL (`RYMEC-AttendX`, `23` relational tables via Prisma ORM)
- **Email OTP Dispatch:** Gmail SMTP (SSL 465) for Student/Faculty registration verification and password recovery

---

## 1. End-to-End Full-Stack System Architecture

```mermaid
flowchart TD
    subgraph Clients["1. Client Layer (Liquid Glass + Claymorphism UI)"]
        Stu["Student Browser / Mobile"]
        Fac["Faculty Classroom PC / Tablet"]
        HOD["Department Admin (HOD)"]
        Adm["Super Admin Console"]
    end

    subgraph Edge["2. Vercel Edge & Static Delivery"]
        CDN["Vercel Global Edge Network"]
        SPA["React 18 + Vite Production Bundle"]
    end

    subgraph Serverless["3. Vercel Serverless Express API (/api/*)"]
        Entry["api/index.ts + backend/src/app.ts\n(Helmet, CORS, Cache-Control: no-store)"]
        AuthAPI["/api/auth\nDirect Login, Student & Faculty Register,\nForgot Password, Profile & Avatar"]
        SessionAPI["/api/sessions\nCreate Session, 90s Code Gen,\nApproval Center, Bulk Review, Finalize"]
        StudentAPI["/api/student\nDashboard, Simulator, Appeals"]
        IntegrityAPI["/api/integrity\nProxy Alerts, Incidents, Escalation"]
        AdminAPI["/api/admin\nKPIs, VTU Metadata, Add Subject,\nPolicies, Audit Logs, Neon DB Explorer"]
        NotifAPI["/api/notifications\nIn-App Alerts & Read Tracking"]
    end

    subgraph Services["4. Security, Crypto & Notification Services"]
        JWT["JWT Auth + RBAC Middleware"]
        Crypto["HMAC-SHA256 6-Char Code Engine\n(90s TTL + Constant-Time Verify)"]
        Mailer["Nodemailer Gmail SMTP (SSL 465)"]
        Risk["Anti-Proxy & Anomaly Scoring Engine"]
        Audit["Immutable AuditLog Service"]
    end

    subgraph Data["5. Neon Serverless PostgreSQL"]
        Prisma["Prisma ORM v5.22"]
        Neon[("Neon PostgreSQL (neondb)\n23 Relational Tables")]
    end

    Stu --> CDN
    Fac --> CDN
    HOD --> CDN
    Adm --> CDN
    CDN --> SPA
    SPA -->|"HTTPS JSON (cache: no-store)"| Entry
    Entry --> AuthAPI
    Entry --> SessionAPI
    Entry --> StudentAPI
    Entry --> IntegrityAPI
    Entry --> AdminAPI
    Entry --> NotifAPI

    AuthAPI --> JWT
    AuthAPI --> Mailer
    SessionAPI --> Crypto
    SessionAPI --> Risk
    AuthAPI --> Audit
    SessionAPI --> Audit
    AdminAPI --> Audit

    AuthAPI --> Prisma
    SessionAPI --> Prisma
    StudentAPI --> Prisma
    IntegrityAPI --> Prisma
    AdminAPI --> Prisma
    NotifAPI --> Prisma
    Prisma --> Neon
```

---

## 2. Frontend Component & State Architecture

```mermaid
flowchart TD
    Main["main.tsx -> App.tsx"] --> ThemeCtx["ThemeContext\n(Light / Dark Mode + Blended Select CSS)"]
    Main --> AuthCtx["AuthContext\n(JWT Session, User Profile, Toasts, Cloud Sync)"]

    AuthCtx -->|"Unauthenticated"| LoginPage["LoginPage.tsx"]
    LoginPage --> LoginTab["Login Tab\n(Email + Password + Eye Toggle + Forgot Password)"]
    LoginPage --> StuRegTab["Student Register Tab\n(USN, Branch, Sem, Sec, Accommodation,\nPhoto Upload, Eye Toggle, Email OTP)"]
    LoginPage --> FacRegTab["Faculty Register Tab\n(Employee Code, Branch, Designation,\nPhoto Upload, Eye Toggle, Email OTP)"]

    AuthCtx -->|"Authenticated"| Shell["AppShell.tsx\n(Sticky Glass Navbar, Notifications,\nAvatar Pill, Mobile Drawer)"]
    Shell --> ProfileModal["ProfileModal.tsx\n(Edit Name, Phone, Designation/Accommodation,\nCompress & Save Avatar, Change Password)"]

    Shell -->|"Role: STUDENT"| StuDash["StudentDashboard.tsx\n(6-Char Code Entry, QR/Wi-Fi Signal,\nAttendance Simulator & Calendar, Appeals)"]
    Shell -->|"Role: FACULTY"| FacDash["FacultyDashboard.tsx\n(Branch/Sem/Sec Session Modal,\nInline +Add Subject, Section Student Directory)"]
    FacDash --> ApprovalCenter["LiveApprovalCenter.tsx\n(DynamicCodePanel 90s Ring,\nApprove / Reject / Bulk / Finalize / CSV)"]
    Shell -->|"Role: ADMIN / DEPT_ADMIN"| AdmDash["AdminDashboard.tsx\n(KPIs, AI Insights, Campus Directory,\nPolicies & Audit, Neon DB Tables Explorer)"]
```

---

## 3. Authentication, Separate Registration & Profile Architecture

### 3A. Direct Login & Password Visibility
```mermaid
sequenceDiagram
    autonumber
    actor U as Student / Faculty / Admin
    participant UI as LoginPage (Eye Toggle Enabled)
    participant API as POST /api/auth/login
    participant DB as Neon PostgreSQL

    U->>UI: Enter Email & Password (optional Eye show/hide)
    UI->>API: POST /api/auth/login { email, password }
    API->>DB: Lookup User + Role + Department + Profile
    API->>API: Verify bcrypt password hash
    API->>DB: Update lastLoginAt & record USER_LOGIN AuditLog
    API-->>UI: { require2FA: false, token: JWT, user (with avatarUrl) }
    UI->>U: Direct redirect to Role Dashboard (no login OTP needed)
```

### 3B. Separate Student & Faculty Registration + Photo Onboarding
```mermaid
flowchart LR
    Choice{"Registration Tab"} -->|"Student Register"| StuForm["Name, USN, Email, Branch, Sem, Sec,\nAccommodation, Password + Optional Photo"]
    Choice -->|"Faculty Register"| FacForm["Name, Employee Code, Email, Branch,\nDesignation, Phone, Password + Optional Photo"]

    StuForm -->|"POST /api/auth/register"| OTP1["6-Digit OTP via Gmail SMTP"]
    FacForm -->|"POST /api/auth/register-faculty"| OTP2["6-Digit OTP via Gmail SMTP"]

    OTP1 -->|"POST /api/auth/verify-registration\n(+ compressed avatarUrl)"| ProvisionStu["Create User + Student + Device\n+ Auto-Enroll Semester Subjects"]
    OTP2 -->|"POST /api/auth/verify-faculty-registration\n(+ compressed avatarUrl)"| ProvisionFac["Create User + Faculty Profile\nin Selected Department"]

    ProvisionStu --> JWT1["Return Auth JWT + Enter Student Dashboard"]
    ProvisionFac --> JWT2["Return Auth JWT + Enter Faculty Dashboard"]
```

### 3C. Unified Account Profile & Photo Update (`ProfileModal`)
```mermaid
flowchart LR
    Trigger["Click Avatar / Name in AppShell"] --> Modal["ProfileModal.tsx"]
    Modal --> Photo["avatar.ts: resizeAvatarFile(file, 256px)\nClient-Side Canvas JPEG Compression"]
    Modal --> Details["Edit Full Name, Phone,\nAccommodation or Designation"]
    Modal --> Password["Optional Password Change\n(Current + New Password with Eye Toggles)"]
    Photo --> Save["PUT /api/auth/profile"]
    Details --> Save
    Password --> Save
    Save --> DBUpdate["Update User + Student/Faculty in Neon DB"]
    DBUpdate --> SyncUI["Update AuthContext User State Immediately"]
```

---

## 4. VTU 2022 Curriculum & Faculty Session Creation Architecture

- **8 Branches:** `CSE`, `ISE`, `DS` (Data Science), `CYBER` (Cyber Security), `ECE`, `EEE`, `MECH`, `CIVIL`
- **Coverage:** Semesters `1–8` (`256` sections across `A–D`, `326` pre-seeded VTU 2022 Scheme subjects)

```mermaid
flowchart TD
    OpenModal["Faculty Clicks Start New Class Session"] --> Selectors["Select Branch, Semester & Section (A-D)\n+ Classroom Number"]
    Selectors --> Filter["Filter VTU Subjects for Branch + Semester"]
    Filter --> Check{"Subject Present\nin Dropdown?"}
    Check -->|"Yes"| Pick["Select VTU Subject"]
    Check -->|"No (Missing Subject)"| InlineAdd["Click + Add Missing Subject\nEnter Code, Name, Scheme, Credits"]
    InlineAdd -->|"POST /api/admin/subjects"| SaveSubj["Create Subject in Neon DB\n+ Auto-Enroll Matching Students"]
    SaveSubj --> Optimistic["Optimistic UI Update + Auto-Select New Subject"]
    Pick --> Launch["Click Launch Session (POST /api/sessions)"]
    Optimistic --> Launch
    Launch --> Enroll["Upsert Section + Auto-Enroll Section Students"]
    Enroll --> Center["Open LiveApprovalCenter for New Session"]
```

---

## 5. 90-Second Dynamic Code & Zero-Trust Attendance Workflow

```mermaid
sequenceDiagram
    autonumber
    actor Fac as Faculty Member
    participant LAC as LiveApprovalCenter
    participant API as Express Sessions API
    participant DB as Neon PostgreSQL
    participant StuUI as StudentDashboard (SixCharCodeInput)
    actor Stu as Student

    Fac->>LAC: Click Generate Code
    LAC->>API: POST /api/sessions/:id/generate-code
    API->>API: Generate random 6-char code + HMAC-SHA256 hash
    API->>DB: Store AttendanceCode (90s TTL) + Set VERIFICATION_OPEN
    API-->>LAC: Return plaintext code + expiresAt (90s ring)
    StuUI->>API: Auto-poll /api/student/dashboard (every 5s)
    API-->>StuUI: Show active code window & countdown
    Stu->>StuUI: Enter 6-char code + device fingerprint + Wi-Fi signal
    StuUI->>API: POST /api/sessions/:id/submit-code
    API->>API: Verify HMAC hash, expiry & anti-proxy signals
    API->>DB: Create AttendanceRequest (status = PENDING)
    LAC->>API: Auto-poll /approval-center (every 4s)
    API-->>LAC: Display student submission + risk badges
    Fac->>LAC: Verify physical presence -> Approve / Bulk Approve / Reject
    Fac->>LAC: Click Finalize Session
    LAC->>API: POST /api/sessions/:id/finalize
    API->>DB: Mark APPROVED -> PRESENT, Non-Submitters -> ABSENT
```

---

## 6. Anti-Proxy Integrity, Progressive Escalation & Appeals

```mermaid
flowchart TD
    Submit["Student Code Submission"] --> Signals["Evaluate Device Binding, Subnet IP,\nEntry Barcode & Timing"]
    Signals --> Score{"Anomaly / Risk\nScore >= 0.65?"}
    Score -->|"Yes"| Alert["Create ProxyAlert (HIGH Severity)"]
    Score -->|"No"| Queue["Enter Faculty PENDING Queue"]
    Alert --> Queue

    Queue --> Review{"Faculty Review"}
    Review -->|"Approve"| Present["Finalized as PRESENT"]
    Review -->|"Reject / Flag Proxy"| Incident["Create AttendanceIncident"]

    Incident --> Escalate{"Prior Confirmed\nIncidents Count"}
    Escalate -->|"0"| T1["Tier 1: WARNING"]
    Escalate -->|"1"| T2["Tier 2: FACULTY AUDIT"]
    Escalate -->|"2"| T3["Tier 3: HOD ESCALATION"]
    Escalate -->|">= 3"| T4["Tier 4: PARENT NOTIFICATION"]

    Incident --> Appeal["Student Submits Grievance Appeal"]
    Appeal --> HODReview{"Faculty / HOD Decision"}
    HODReview -->|"Approved"| Excused["Attendance Restored to EXCUSED"]
    HODReview -->|"Denied"| Upheld["Incident Upheld"]
```

---

## 7. Serverless Cloud Sync & Admin Neon DB Explorer Architecture

```mermaid
flowchart LR
    subgraph Sync["Zero-Stale Serverless Sync"]
        ClientFetch["frontend/src/lib/api.ts\n(fetch cache: no-store)"] -->|"Every API Call"| ApiHeaders["backend/src/app.ts\n(Cache-Control: no-store)"]
        ApiHeaders --> DirectPG["Direct Neon DB Queries\n(No cross-lambda stale cache)"]
        DirectPG --> Poll["Automatic Foreground Polling\n4s Approval / 5s Student / 6s Faculty"]
    end

    subgraph Explorer["Admin Neon DB Tables Explorer"]
        Admin["AdminDashboard -> Neon DB Tables Tab"] -->|"GET /api/admin/db-tables?table=..."| Guard["requireAuth + RoleName.ADMIN\n+ information_schema Table Allowlist"]
        Guard --> Redact["Strip password_hash &\nSummarize Long avatar_url"]
        Redact --> TableUI["Render All 23 Live Neon Tables &\nRow Counts Inside Production Site"]
    end
```

---

## 8. Database Entity-Relationship Diagram (23 Models)

```mermaid
erDiagram
    Role ||--o{ User : assigns
    Department ||--o{ User : belongs_to
    Department ||--o{ Section : has
    Department ||--o{ Subject : offers
    Semester ||--o{ Section : groups
    Semester ||--o{ Subject : schedules

    User ||--o| Student : profile
    User ||--o| Faculty : profile
    Section ||--o{ Student : enrolls
    Student ||--o{ StudentDevice : binds
    Student ||--o{ Enrollment : registers
    Subject ||--o{ Enrollment : includes

    Subject ||--o{ ClassSession : conducts
    Section ||--o{ ClassSession : attends
    Faculty ||--o{ ClassSession : teaches

    ClassSession ||--o{ AttendanceCode : issues
    ClassSession ||--o{ AttendanceRequest : receives
    ClassSession ||--o{ AttendanceRecord : finalizes
    ClassSession ||--o{ ProxyAlert : flags

    Student ||--o{ AttendanceIncident : receives
    AttendanceIncident ||--o{ StudentAppeal : challenges
    User ||--o{ AuditLog : records
```

---

## 👥 Institutional Staff & Admin Accounts

Master password for seeded institutional accounts: **`AttendX@2026`**

| Role | Institutional Email | Name & Designation |
| :--- | :--- | :--- |
| **Faculty (Primary)** | `prof.ananya@rymec.edu.in` | Dr. Ananya Rao • Associate Professor (CSE) |
| **Faculty (Secondary)** | `prof.vikram@rymec.edu.in` | Prof. Vikram Kulkarni • Assistant Professor (CSE) |
| **Department Admin** | `hod.cse@rymec.edu.in` | Dr. Kavitha Murthy • HOD Computer Science |
| **Super Administrator** | `admin@rymec.edu.in` | Dr. Rajeshwar Deshmukh • Institution Admin (includes **Neon DB Tables** Explorer) |

> Students and new faculty can self-register directly from the **Student Register** and **Faculty Register** tabs on the login page.

---

## 🚀 Local Development Setup

### Prerequisites
- **Node.js** v18+ / v20+
- **npm** v9+

### 1. Clone the Repository
```bash
git clone https://github.com/kvenugopalk56-design/RYMEC-AttendX.git
cd RYMEC-AttendX
```

### 2. Configure Environment Variables
Create `backend/.env`:
```env
NODE_ENV=development
PORT=4000
FRONTEND_URL=http://localhost:5173
DATABASE_URL="postgresql://<user>:<password>@<neon-host>/neondb?sslmode=require"
JWT_SECRET="your-jwt-secret"
JWT_EXPIRES_IN="12h"
CODE_HMAC_SECRET="your-hmac-secret"
SMTP_HOST="smtp.gmail.com"
SMTP_PORT=465
SMTP_USER="your-email@gmail.com"
SMTP_PASS="your-app-password"
SMTP_FROM="RYMEC AttendX <your-email@gmail.com>"
```

### 3. Install, Sync Database & Run
```bash
# Backend
cd backend
npm install
npx prisma db push
npx tsx prisma/seed.ts
npm run dev

# Frontend (new terminal)
cd frontend
npm install
npm run dev
```

Open **`http://localhost:5173`** in your browser.

---

## 📜 Academic Integrity Disclaimer

RYMEC AttendX was developed for **Rao Bahadur Y. Mahabaleswarappa Engineering College (RYMEC), Ballari** to uphold institutional transparency, fair grievance redressal, and verified classroom attendance.
