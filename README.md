# 🎓 RYMEC AttendX
### Smart Campus Attendance, VTU Curriculum & Academic Integrity Platform
**Rao Bahadur Y. Mahabaleswarappa Engineering College (RYMEC), Ballari**

[![Live Site](https://img.shields.io/badge/Live-rymec--attendx--frontend.vercel.app-000000?logo=vercel)](https://rymec-attendx-frontend.vercel.app)
[![GitHub Repository](https://img.shields.io/badge/GitHub-RYMEC--AttendX-181717?logo=github)](https://github.com/kvenugopalk56-design/RYMEC-AttendX)
[![Database](https://img.shields.io/badge/Database-Neon%20Serverless%20Postgres-00E599?logo=postgresql)](https://neon.tech)
[![Design](https://img.shields.io/badge/UI%2FUX-Liquid%20Glass%20%2B%20Claymorphism-8B5CF6)](https://tailwindcss.com)

---

## 🌐 Live Deployment

- **Production Web App & API:** [https://rymec-attendx-frontend.vercel.app](https://rymec-attendx-frontend.vercel.app)
- **Hosting & Serverless API:** Vercel (`api/index.ts` Express Serverless Functions + Vite React SPA)
- **Database Engine:** Neon Cloud Serverless PostgreSQL (`RYMEC-AttendX`) via Prisma ORM
- **Email OTP Dispatch:** Gmail SMTP (SSL 465) for registration & password recovery verification

---

## ✨ Key Features

1. **Streamlined Authentication & Separate Registration:**
   - **Direct Login:** Instant email + password sign-in for all verified accounts without repetitive OTP prompts on every login, complete with **password visibility (`Eye` / `EyeOff`) toggles** across all password fields.
   - **Separate Student & Faculty Registration:** Dedicated **Student Register** and **Faculty Register** flows on the login dashboard with 6-digit email OTP verification, automatic section/department assignment, and optional profile photo upload.
   - **Forgot Password Recovery:** Self-service 6-digit email OTP password reset flow.
2. **Unified Account Profile & Photo Management:**
   - Available across **all roles** (`STUDENT`, `FACULTY`, `DEPT_ADMIN`, `ADMIN`) via the top-bar profile button.
   - Upload, change, or remove profile photos (client-side compressed), update personal details (`Full Name`, `Phone`, `Accommodation` / `Designation`), and change passwords securely.
3. **Full VTU 2022 Scheme Engineering Curriculum:**
   - Pre-seeded across **8 engineering branches** (`CSE`, `ISE`, `DS`, `CYBER`, `ECE`, `EEE`, `MECH`, `CIVIL`), **Semesters 1–8**, and **256 sections** (Sections A–D) with **326 VTU subjects**.
   - **Faculty Inline Subject Creation:** If a subject is missing while starting a class session, faculty can add it (`code`, `name`, `scheme`, `credits`) directly inside the **Start New Class Session** modal and launch immediately.
   - **Section Roster Collection:** Registered students are automatically grouped by Branch, Semester, and Section in the Faculty Dashboard.
4. **Cryptographic 90-Second Dynamic Attendance & Zero-Trust Approval:**
   - Faculty generate HMAC-SHA256 hashed 6-character rotating codes valid for 90 seconds.
   - Student code submissions enter a strict `PENDING` queue requiring faculty verification in the **Live Approval Center** before marking `PRESENT` or `ABSENT`.
   - Real-time cloud sync (`Cache-Control: no-store` + automatic polling / Socket.IO in local dev) ensures instant reflection of sessions, codes, approvals, and curriculum updates.
5. **Anti-Proxy Integrity & Student Appeals:**
   - Evaluates device fingerprint binding, campus Wi-Fi/subnet signals, and barcode scans, with progressive escalation and a formal student grievance appeal workflow.

---

## 🏗️ Architecture

```mermaid
flowchart TD
    Clients["Student / Faculty / HOD / Admin Browsers\n(React 18 + Liquid Glass UI)"] --> VercelCDN["Vercel Edge & Static SPA"]
    VercelCDN -->|/api/*| ExpressFn["Vercel Serverless Express API (api/index.ts)"]
    ExpressFn --> Auth["/api/auth (Direct Login, Student & Faculty Register, Profile, Reset)"]
    ExpressFn --> Sessions["/api/sessions (90s Dynamic Codes, Approval Center, Finalize)"]
    ExpressFn --> Student["/api/student (Dashboard, Simulator, Appeals)"]
    ExpressFn --> Admin["/api/admin (VTU Curriculum, Metadata, Policies, Audit)"]
    ExpressFn --> Integrity["/api/integrity (Proxy Alerts & Escalation)"]
    Auth --> SMTP["Gmail SMTP (Registration & Password Reset OTPs)"]
    ExpressFn --> Prisma["Prisma ORM (v5.22)"]
    Prisma --> Neon[("Neon Serverless PostgreSQL")]
```

---

## 🗄️ Database Models (Prisma + Neon PostgreSQL)

- `User` (`avatarUrl`, credentials, role & department relations) & `Role` (`ADMIN`, `DEPT_ADMIN`, `FACULTY`, `STUDENT`)
- `Department`, `Semester`, `Section`, `Subject`, `Enrollment`, `Timetable`
- `Faculty`, `Student`, `StudentDevice`
- `ClassSession`, `AttendanceCode`, `AttendanceRequest`, `AttendanceRecord`, `AttendanceEntryLog`
- `ProxyAlert`, `AttendanceIncident`, `StudentAppeal`, `AttendancePolicy`
- `Notification`, `AuditLog`

---

## 👥 Institutional Staff & Admin Accounts

Master password for seeded institutional accounts: **`AttendX@2026`**

| Role | Institutional Email | Name & Designation |
| :--- | :--- | :--- |
| **Faculty (Primary)** | `prof.ananya@rymec.edu.in` | Dr. Ananya Rao • Associate Professor (CSE) |
| **Faculty (Secondary)** | `prof.vikram@rymec.edu.in` | Prof. Vikram Kulkarni • Assistant Professor (CSE) |
| **Department Admin** | `hod.cse@rymec.edu.in` | Dr. Kavitha Murthy • HOD Computer Science |
| **Super Administrator** | `admin@rymec.edu.in` | Dr. Rajeshwar Deshmukh • Institution Admin |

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
