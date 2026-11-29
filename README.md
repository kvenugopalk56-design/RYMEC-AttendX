# RYMEC AttendX — AI-Powered Smart Campus Attendance & Integrity Management System

RYMEC AttendX is a full-stack, multi-role college attendance and academic integrity platform featuring dynamic 90-second 6-character classroom codes, mandatory faculty physical-presence approval, anti-proxy device/network intelligence, subject-wise incident escalation, transparent student appeals, and explainable AI analytics.

## Tech Stack
- **Frontend:** React 18, Vite, TypeScript, Tailwind CSS, Framer Motion, Lucide React, Recharts, Socket.IO Client
- **Backend:** Node.js, Express.js, TypeScript, Prisma ORM, PostgreSQL, Socket.IO, JWT, bcryptjs, Zod
- **AI/ML Service:** Python, FastAPI, Scikit-learn (`IsolationForest` + linear trend analysis) with deterministic rules fallback
- **Local Zero-Dependency PostgreSQL Mode:** Embedded PGlite PostgreSQL wire-protocol runner (`npm run dev:pglite`) when external PostgreSQL / Docker is unavailable

## Folder Structure
```text
rymec-attendx/
├── backend/       # Express API, Socket.IO, Prisma schema, migrations, seed & Vitest suite
├── frontend/      # React + Vite Liquid Glass UI & Vitest component tests
├── ml-service/    # FastAPI + Scikit-learn explainable anomaly microservice
├── docker-compose.yml
├── API_DOCS.md
└── .env.example
```

## Demo Credentials (Password for all: `AttendX@2026`)
| Role | Email | Notes |
|---|---|---|
| Faculty | `prof.ananya@rymec.edu.in` | Dr. Ananya Rao (CSE) |
| Student | `student@rymec.edu.in` | Aarav Sharma (`3VC24CS001`) |
| Student 2 | `priya@rymec.edu.in` | Priya Nair (`3VC24CS002`) |
| Admin | `admin@rymec.edu.in` | Institution Super Admin |
| Dept Admin | `hod.cse@rymec.edu.in` | HOD CSE |

## Quick Start (Local Mode — No Docker/Postgres Required)
1. **Start Backend + Embedded PostgreSQL (auto-migrates & seeds 23 tables):**
   ```bash
   cd backend
   npm install
   npm run dev:pglite
   ```
2. **Start Frontend (in a second terminal):**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
3. Open `http://localhost:5173`.

## Production / Docker Compose Start
```bash
docker compose up --build
```

## Running Tests
- **Backend Integration & Unit Tests (PostgreSQL via PGlite):**
  ```bash
  cd backend && npm test
  ```
- **Frontend Component Tests:**
  ```bash
  cd frontend && npm test
  ```
- **Python ML Service Tests (when Python 3.11+ is installed):**
  ```bash
  cd ml-service && pip install -r requirements.txt && pytest
  ```

## Deployment Notes
- Configure `DATABASE_URL`, `JWT_SECRET`, `CODE_HMAC_SECRET`, and optional `SMTP_*` / `ML_SERVICE_URL` in `backend/.env`.
- Run `npx prisma migrate deploy` and `npm run build && npm start` for the backend, and `npm run build` for the frontend static bundle.
