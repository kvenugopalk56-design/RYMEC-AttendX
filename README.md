# 🎓 RYMEC AttendX
### AI-Powered Smart Campus Attendance & Academic Integrity Management System
**Rao Bahadur Y. Mahabaleswarappa Engineering College (RYMEC), Ballari**

[![GitHub Repository](https://img.shields.io/badge/GitHub-RYMEC--AttendX-181717?logo=github)](https://github.com/kvenugopalk56-design/RYMEC-AttendX)
[![Database](https://img.shields.io/badge/Database-Neon%20Serverless%20Postgres-00E599?logo=postgresql)](https://neon.tech)
[![Security](https://img.shields.io/badge/Security-2--Step%20Authentication%20(2FA)-0284C7?logo=gmail)](https://gmail.com)
[![Design](https://img.shields.io/badge/UI%2FUX-Liquid%20Glass%20%2B%20Claymorphism-8B5CF6)](https://tailwindcss.com)

---

## 🌐 Live Access

- **Public Cloudflare Edge URL:** [https://remote-dublin-kong-particles.trycloudflare.com](https://remote-dublin-kong-particles.trycloudflare.com)
- **Local Development URL:** `http://localhost:5173/`
- **Backend API Endpoint:** `http://localhost:4000/api`
- **Database Engine:** Neon Cloud Serverless PostgreSQL (`ep-twilight-sky-bd5656sw-pooler`)
- **2FA Notification Dispatch:** Connected to `rymec.ismart12@gmail.com` via secure Gmail SMTP (SSL 465)

---

## 🏛️ System Overview

RYMEC AttendX is an enterprise-grade smart campus attendance platform engineered to eliminate academic proxy attendance and automate attendance workflows across engineering departments.

### Key Innovations:
1. **2-Step Authentication (2FA):** Production-grade authentication with real-time 6-digit verification codes delivered via secure Gmail SMTP to institutional inboxes.
2. **Cryptographic 90-Second Dynamic Codes:** Faculty-initiated, HMAC-SHA256 hashed 6-character rotating codes valid only during the final 10 minutes of class.
3. **Zero-Trust Submission Protocol:** Submitting a dynamic code **never** marks a student as `PRESENT`. Submissions enter a strict `PENDING` queue requiring physical headcount verification by the faculty.
4. **Multi-Layer Anti-Proxy Defense:** Evaluates device hardware binding, campus Wi-Fi subnet prefixes (`10.20.4.x`), gate barcode scans, and behavioral submission times.
5. **Explainable AI Anomaly Detection:** Scikit-learn `IsolationForest` microservice delivering probabilistic risk scoring and transparent rationale.
6. **Progressive Incident Escalation & Student Appeals:** Automated multi-tier escalation (Warning $\rightarrow$ Faculty Audit $\rightarrow$ HOD Review $\rightarrow$ Parent Notification) with a formal student grievance appeal pipeline.

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    subgraph Clients["1. Client Devices (Liquid Glass UI)"]
        S[Student Smartphone / Laptop]
        F[Faculty Tablet / Classroom PC]
        A[Super Admin Console]
        H[HOD Department Dashboard]
    end

    subgraph Edge["2. Edge & Networking Layer"]
        CF[Cloudflare Edge Tunnel / trycloudflare.com]
        Vite[Vite Reverse Proxy & Static Asset Engine]
    end

    subgraph Frontend["3. React 18 Frontend Layer"]
        Shell[AppShell & Liquid Glass Navigation]
        AuthCtx[Auth & 2FA Context Provider]
        LiveApproval[Faculty Live Approval Center]
        CodeInput[6-Char Code Entry & Verification Ring]
        Simulator[What-If Attendance Simulator]
        Terminal[Live Security Terminal Activity Stream]
    end

    subgraph Backend["4. Node.js + Express API Layer"]
        AuthRoutes["/api/auth (2FA & Session Tokens)"]
        SessionRoutes["/api/sessions (Code Gen, Submissions, Approvals)"]
        StudentRoutes["/api/student (Dashboard, Attendance, Appeals)"]
        IntegrityRoutes["/api/integrity (Proxy Alerts & Disciplinary)"]
        AdminRoutes["/api/admin (KPIs, Policies, Audit Logs)"]
        SocketIO["Socket.IO Server (Real-Time Live Telemetry)"]
    end

    subgraph Services["5. Security & Intelligence Services"]
        MailService["Gmail SMTP 2FA Dispatcher (SSL 465)"]
        AnomalyEngine["Rules Engine + Anomaly Merging"]
        EscalationService["Progressive Escalation Engine"]
        AuditService["Immutable Audit Logger"]
    end

    subgraph ML["6. Python AI Microservice"]
        FastAPI["FastAPI App (/analyze-submission)"]
        IsoForest["Scikit-learn IsolationForest ML Model"]
    end

    subgraph Database["7. Neon Cloud PostgreSQL Layer"]
        Prisma["Prisma ORM Client & Migrations"]
        NeonDB[("Neon Cloud PostgreSQL\n23 Models & Pooled Connections")]
    end

    Clients --> CF --> Vite --> Shell
    Shell --> Frontend
    Frontend -->|REST APIs| Backend
    Frontend <-->|WebSockets| SocketIO
    AuthRoutes --> MailService
    SessionRoutes --> AnomalyEngine
    AnomalyEngine <--> FastAPI --> IsoForest
    SessionRoutes --> EscalationService
    Backend --> AuditService
    Backend --> Prisma --> NeonDB
```

---

## 🔄 Core Workflows & Block Diagrams

### Workflow 1: 2-Step Authentication (2FA) with Gmail SMTP

```mermaid
sequenceDiagram
    autonumber
    actor User as User (Faculty / Student / Admin)
    participant UI as Login Interface
    participant API as Auth Service (Express)
    participant SMTP as Gmail SMTP Server
    participant Inbox as rymec.ismart12@gmail.com
    participant DB as Neon PostgreSQL

    User->>UI: Enter Email & Password
    UI->>API: POST /api/auth/login { email, password }
    API->>DB: Query user & verify bcrypt password hash
    DB-->>API: User authenticated
    API->>API: Generate 6-digit OTP & 10-minute session token
    API->>SMTP: Dispatch verification email (Port 465 SSL)
    SMTP->>Inbox: Deliver 6-digit verification code
    API-->>UI: { require2FA: true, twoFactorToken }
    UI->>UI: Transition to 2-Step Verification Card
    User->>Inbox: Read 6-digit OTP code
    User->>UI: Enter 6 digits in code input cells
    UI->>API: POST /api/auth/verify-2fa { twoFactorToken, code }
    API->>API: Validate code match & expiry
    API->>DB: Update lastLoginAt & log USER_LOGIN audit event
    API-->>UI: { token: JWT, user: UserProfile }
    UI->>User: Enter Role Workspace Dashboard
```

---

### Workflow 1B: Clean Student Self-Registration & Neon DB Provisioning

```mermaid
sequenceDiagram
    autonumber
    actor Stu as New Student
    participant UI as Registration Interface
    participant API as Auth Service (Express)
    participant SMTP as Gmail SMTP Server (Port 465)
    participant Mailbox as rymec.ismart12@gmail.com
    participant Neon as Neon PostgreSQL Database

    Stu->>UI: Enter Details: Name, USN, Email ID, Branch, Sem, Section, Accommodation, Password
    UI->>API: POST /api/auth/register { name, usn, email, branch, semester, section, accommodation, password }
    API->>Neon: Verify USN & Email uniqueness
    Neon-->>API: Uniqueness confirmed
    API->>API: Generate 6-digit Registration OTP & registerToken
    API->>SMTP: Dispatch OTP with student profile card (SSL 465)
    SMTP->>Mailbox: Deliver registration verification code
    API-->>UI: { require2FA: true, registerToken }
    UI->>UI: Show 6-digit verification screen (with auto-focus & paste)
    Stu->>Mailbox: Retrieve 6-digit verification code
    Stu->>UI: Enter 6-digit code
    UI->>API: POST /api/auth/verify-registration { registerToken, code }
    API->>API: Validate OTP match & session validity
    API->>Neon: 1. Hash password with bcrypt
    API->>Neon: 2. Create User record (Role: STUDENT)
    API->>Neon: 3. Upsert Department, Semester & Section
    API->>Neon: 4. Create Student record (USN, Accommodation: Day Scholar/Hostel/PG)
    API->>Neon: 5. Register initial StudentDevice fingerprint
    API->>Neon: 6. Auto-enroll student into active Semester Subjects
    API->>Neon: 7. Insert AuditLog ('USER_REGISTERED')
    API-->>UI: { token: JWT, user: StudentProfile }
    UI->>Stu: Redirect to Student Portal with live attendance dashboard
```

---

### Workflow 2: Dynamic 90-Second Cryptographic Attendance Code

```mermaid
flowchart LR
    Start([Faculty Starts Class]) --> CheckTime{Final 10 Mins\nof Class?}
    CheckTime -- No --> Wait[Attendance Window Locked]
    CheckTime -- Yes --> GenCode[Backend Generates Cryptographic 6-Char Code\nHMAC-SHA256 Hashed]
    GenCode --> SocketEmit[Broadcast Session State via Socket.IO]
    SocketEmit --> Timer[90-Second Countdown Starts]
    Timer --> UI[Faculty Projected Screen\nAnimated 6-Char Code + SVG Progress Ring]
    UI --> Expired{90s Elapsed?}
    Expired -- Yes --> Invalidate[Deactivate Code Hash in Neon DB]
    Invalidate --> Regenerate[Faculty Authorized to Regenerate Token]
    Expired -- No --> Accepts[Accepting Student Submissions]
```

---

### Workflow 3: Student Code Submission & Anti-Proxy Analysis

```mermaid
flowchart TD
    Sub[Student Enters 6-Character Code on Mobile] --> HashCheck{Code Valid &\nNot Expired?}
    HashCheck -- No --> Reject[Reject: Code Expired or Invalid]
    HashCheck -- Yes --> RateLimit{Rate Limit &\nDuplicate Check}
    RateLimit -- Duplicate --> DuplicateErr[Reject: Already Submitted]
    RateLimit -- Pass --> Checks[Multi-Layer Integrity Assessment]

    subgraph IntegrityEvaluation["Integrity Verification Pipeline"]
        Checks --> DevCheck[Device Fingerprint Binding Check]
        Checks --> NetCheck[Subnet IP Verification: 10.20.4.x]
        Checks --> BarcodeCheck[Classroom Entry Barcode Scan]
    end

    IntegrityEvaluation --> MLService[Call FastAPI IsolationForest Anomaly Model]
    MLService --> ScoreCalculation[Compute Anomaly Score: 0.00 to 1.00]
    
    ScoreCalculation --> RiskBranch{Risk Score >= 0.65?}
    RiskBranch -- Yes --> FlagAlert[Generate HIGH Severity Proxy Alert]
    RiskBranch -- No --> CleanStatus[Mark Verification Clean]

    FlagAlert --> PendingQueue[Create PENDING Request in Neon DB]
    CleanStatus --> PendingQueue
    
    PendingQueue --> LockStatus[Status = PENDING\nWAITING FOR FACULTY APPROVAL\nNEVER AUTO-PRESENT]
```

---

### Workflow 4: Faculty Live Approval Center

```mermaid
sequenceDiagram
    autonumber
    actor Fac as Faculty Member
    participant LiveCenter as Live Approval Center
    participant Sockets as Socket.IO Engine
    participant DB as Neon PostgreSQL
    actor Stu as Enrolled Students

    Fac->>LiveCenter: Open Classroom Session
    LiveCenter->>DB: Fetch enrolled students & prior incident flags
    DB-->>LiveCenter: Full Student Roster Loaded
    Stu->>Sockets: Code submitted (PENDING status)
    Sockets-->>LiveCenter: Real-time row update with risk badges & subnet
    LiveCenter->>Fac: Display Live Metrics (Submitted, Pending, Flagged)
    Fac->>Fac: Conduct Physical Classroom Headcount Check
    
    alt Single Approval
        Fac->>LiveCenter: Click Approve on Student Row
        LiveCenter->>DB: Update Request = APPROVED
    else Bulk Approval
        Fac->>LiveCenter: Select Verified Present Students -> Bulk Approve
        LiveCenter->>DB: Batch update Requests = APPROVED
    else Proxy Rejection
        Fac->>LiveCenter: Flag Suspicious Student -> Provide Rejection Reason
        LiveCenter->>DB: Update Request = REJECTED -> Create Incident
    end

    Fac->>LiveCenter: Finalize Attendance Session
    LiveCenter->>DB: Mark APPROVED students as PRESENT
    LiveCenter->>DB: Mark Non-Submitters as ABSENT
    LiveCenter->>DB: Set Session Status = FINALIZED
    LiveCenter-->>Fac: Session Locked & Exportable to CSV / Audit Logs
```

---

### Workflow 5: Progressive Disciplinary Escalation & Appeals

```mermaid
flowchart TD
    ProxyDetected[Faculty Confirms Proxy / Rejection] --> CheckHistory{Subject Incident\nHistory Count?}
    
    CheckHistory -- 0 Previous --> Esc1["Tier 1: WARNING\nFirst official notice logged"]
    CheckHistory -- 1 Previous --> Esc2["Tier 2: FACULTY DIRECT AUDIT\nMandatory physical ID verification next class"]
    CheckHistory -- 2 Previous --> Esc3["Tier 3: HOD DEPT ESCALATION\nFormal disciplinary hearing scheduled"]
    CheckHistory -- >=3 Previous --> Esc4["Tier 4: PARENT NOTIFICATION\nOfficial notice sent to parent email"]

    Esc1 --> SaveIncident[Record in Neon AttendanceIncident Table]
    Esc2 --> SaveIncident
    Esc3 --> SaveIncident
    Esc4 --> SaveIncident

    SaveIncident --> NotifyStudent[In-App & Email Notification Dispatched]
    NotifyStudent --> AppealOption{Student Submits\nGrievance Appeal?}

    AppealOption -- No --> IncidentStands[Incident Confirmed Permanently]
    AppealOption -- Yes --> AppealForm[Submit Appeal with Evidence / Proof]
    AppealForm --> Reviewer{Reviewed by HOD / Faculty}
    Reviewer -- Approved --> Resolved[Status = UPHELD / EXCUSED\nAttendance Restored to EXCUSED]
    Reviewer -- Rejected --> Dismissed[Status = DISMISSED\nPenalty Maintained]
```

---

## 🎨 Design Philosophy: Liquid Glass Composition

The AttendX frontend visual language blends modern aesthetic disciplines:

- **65% Liquid Glass:** Translucent frosted-glass panels (`backdrop-blur-md`), subtle light refractions, layered glass cards, and fluid navigation transitions.
- **15% Neumorphism:** Softly raised metric cards, tactile inset input fields, and physical button depth.
- **10% Claymorphism:** Rounded, 3D-inspired dimensional dashboard accents and counter elements.
- **5% Bauhaus:** Strict geometric grid layouts, mathematical spacing, and functional typography.
- **5% Cyberpunk / Terminalism:** Real-time monospace telemetry streams (`JetBrains Mono`), security indicators, and incident status highlights.

---

## 🗄️ Database Architecture (Neon PostgreSQL)

AttendX leverages **23 relational models** managed through Prisma ORM on Neon Serverless PostgreSQL:

| Model | Purpose |
| :--- | :--- |
| `User` | Core authentication, role relations, and institutional profile |
| `Role` | RBAC permissions (`ADMIN`, `DEPT_ADMIN`, `FACULTY`, `STUDENT`) |
| `Department` | College departments (`CSE`, `ECE`, `MECH`) with HOD metadata |
| `Semester` & `Section` | Academic hierarchy structuring student cohorts |
| `Subject` & `Enrollment` | Course syllabus, assigned faculty, and credit thresholds |
| `Faculty` & `Student` | Role-specific profile details, USNs, and employee IDs |
| `StudentDevice` | Hardware fingerprint binding and approved smartphone tracking |
| `Timetable` | Weekly scheduled lecture periods and room mappings |
| `ClassSession` | Live and finalized classroom sessions with GPS/beacon configs |
| `AttendanceCode` | Dynamic 90-second cryptographic tokens with HMAC hashes |
| `AttendanceRequest` | Student submission requests evaluated in `PENDING` state |
| `AttendanceRecord` | Finalized attendance states (`PRESENT`, `ABSENT`, `EXCUSED`) |
| `ProxyAlert` | Multi-account, subnet anomaly, and ML risk flags |
| `AttendanceIncident` | Disciplinary tracking with progressive escalation tiers |
| `StudentAppeal` | Student grievance pipeline with resolution history |
| `AttendancePolicy` | Institutional thresholds (75% minimum, proxy penalties) |
| `Notification` | System alerts, security digests, and incident notices |
| `AuditLog` | Append-only immutable log of all critical platform events |

---

## 👥 Demo User Accounts

All accounts use the master password: **`AttendX@2026`**

| Role | Institutional Email | Name & Designation |
| :--- | :--- | :--- |
| **Faculty (Primary)** | `prof.ananya@rymec.edu.in` | Dr. Ananya Rao • Associate Professor (CSE) |
| **Faculty (Secondary)** | `prof.vikram@rymec.edu.in` | Prof. Vikram Kulkarni • Assistant Professor (CSE) |
| **Student (Primary)** | `student@rymec.edu.in` | Aarav Sharma • USN: `3VC24CS001` (CSE-5A) |
| **Student (Flagged)** | `rohan.patil@rymec.edu.in` | Rohan Patil • USN: `3VC24CS003` (Tier 1 Warning) |
| **Super Administrator** | `admin@rymec.edu.in` | Dr. Rajeshwar Deshmukh • Institution Admin |
| **Department Admin** | `hod.cse@rymec.edu.in` | Dr. Kavitha Murthy • HOD Computer Science |

---

## 🚀 Local Installation & Quick Start

### Prerequisites
- **Node.js** v18+ or v20+
- **npm** v9+
- *(Optional)* Python 3.11+ for Scikit-learn ML microservice

### 1. Clone the Repository
```bash
git clone https://github.com/kvenugopalk56-design/RYMEC-AttendX.git
cd RYMEC-AttendX
```

### 2. Configure Environment Variables
In `backend/.env`:
```env
NODE_ENV=production
PORT=4000
FRONTEND_URL=http://localhost:5173
DATABASE_URL="postgresql://neondb_owner:npg_1etfzbMx7Uon@ep-twilight-sky-bd5656sw-pooler.c-8.us-east-2.aws.neon.tech/neondb?sslmode=require"
JWT_SECRET="rymec-attendx-dev-jwt-secret-2026"
JWT_EXPIRES_IN="12h"
CODE_HMAC_SECRET="rymec-attendx-dev-hmac-secret-2026"
SMTP_HOST="smtp.gmail.com"
SMTP_PORT=465
SMTP_USER="rymec.ismart12@gmail.com"
SMTP_PASS="ofmjheywujdzmvdb"
SMTP_FROM="RYMEC AttendX <rymec.ismart12@gmail.com>"
```

### 3. Run the Backend Server
```bash
cd backend
npm install
npm run build
npm start
```

### 4. Run the Frontend Client
```bash
cd ../frontend
npm install
npm run dev
```

### 5. Access the Platform
Open your browser at **`http://localhost:5173`** or your active Cloudflare edge URL.

---

## 🧪 Testing Suite

- **Backend Integration Tests:**
  ```bash
  cd backend && npm test
  ```
- **Frontend Component Tests:**
  ```bash
  cd frontend && npm test
  ```
- **Python ML Tests:**
  ```bash
  cd ml-service && pytest
  ```

---

## 📜 Academic Integrity Disclaimer

RYMEC AttendX was conceptualized and developed for **Rao Bahadur Y. Mahabaleswarappa Engineering College (RYMEC), Ballari**. All rights reserved. Designed to uphold institutional transparency, fair grievance redressal, and continuous attendance verification.
