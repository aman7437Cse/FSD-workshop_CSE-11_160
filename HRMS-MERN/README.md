# PeopleCore HRMS — Enterprise Human Resource Management System

> **Full-Stack MERN Application** with Role-Based Access Control (`ADMIN`, `MANAGER`, `EMPLOYEE`), Real-Time Socket.IO Notifications, Recharts Analytics, and PDF Salary Slip Generation.

---

## Key Features & Modules

1. **Authentication & Role-Based Authorization**
   - JWT authentication stored in `HttpOnly` cookies (`hrms_token`) + Bearer token fallback.
   - Salted `bcrypt` password hashing, `tokenVersion` session invalidation on password reset, and `express-rate-limit` on sensitive auth routes.
   - Strict backend RBAC (`ADMIN`, `MANAGER`, `EMPLOYEE`) + frontend route guards (`ProtectedRoute`, `RoleGuard`).
2. **Employee Management**
   - Full CRUD directory with server-side search, department/status filtering, sorting, and pagination.
   - Unique `EMP-XXXX` employee codes, manager assignment, sensitive compensation isolation (`select: false`), and safe deactivation when historical records exist.
3. **Department Management**
   - Department creation/editing, department head assignment, live aggregated headcount, and employee drill-down.
4. **Attendance Management (`Asia/Kolkata` IST)**
   - Live clock check-in / check-out, duplicate check-in prevention, automatic working-hours calculation, late detection, monthly calendar view, and Admin/Manager reports.
5. **Leave Management**
   - Configurable Casual/Sick/Earned leave policies, overlap prevention, balance verification, Manager team approval/rejection with remarks, audit history, and cancellation with balance refund.
6. **Payroll Management**
   - Configurable salary components (Basic, HRA, Travel/Other Allowances, Tax, PF, Other Deductions), duplicate run guard per `(employeeId, month, year)`, immutable historical payroll snapshots, and downloadable binary PDF payslips (`pdfkit`).
7. **Role-Specific Dashboards, Reports & Real-Time Notifications**
   - Live MongoDB aggregations and interactive Recharts visualizations tailored for Admin, Manager, and Employee dashboards.
   - Five filterable reports (Employee, Department, Attendance, Leave, Payroll) with CSV export.
   - MongoDB + Socket.IO real-time notifications (`notification:new`), unread counter, mark-read actions, and Admin HR announcement broadcasts.

---

## Project Structure

```text
Project webd/
├── backend/
│   ├── server.js                  # HTTP server + Socket.IO entrypoint
│   ├── src/
│   │   ├── app.js                 # Express app, Helmet, CORS, routes, error handler
│   │   ├── config/                # env validation, MongoDB connector, role/status constants
│   │   ├── controllers/           # Thin request/response controllers
│   │   ├── middleware/            # JWT protect, RBAC authorize, Zod validator, rate limiter
│   │   ├── models/                # 8 Mongoose schemas (7 core + LeavePolicy)
│   │   ├── routes/                # Modular Express routers under /api
│   │   ├── seeds/
│   │   │   ├── seedData.js        # Rich multi-department demo dataset
│   │   │   └── createAdmin.js     # Production single-admin bootstrap script
│   │   ├── services/              # Business logic, aggregations & PDF generation
│   │   ├── utils/                 # ApiError, ApiResponse, date/timezone helpers, Socket.IO
│   │   └── validators/            # Zod schemas per module
│   └── tests/                     # Node test runner + Supertest integration suites (34 tests)
├── frontend/
│   ├── vercel.json                # SPA rewrite rules for Vercel hosting
│   └── src/
│       ├── api/                   # Domain Axios API clients
│       ├── components/            # Reusable layout, UI primitives, and Recharts components
│       ├── context/               # AuthContext, NotificationContext (Socket.IO), ToastContext
│       ├── pages/                 # Role-aware pages across all 7 modules + Settings
│       ├── routes/                # AppRoutes with ProtectedRoute & RoleGuard
│       └── utils/                 # Currency, date, and constants helpers
├── docs/                          # Academic project report (MD + PDF) & viva preparation notes
├── API_DOCUMENTATION.md
├── DATABASE_DESIGN.md
├── DEVELOPMENT_PLAN.md
└── render.yaml                    # Render Web Service deployment blueprint
```

---

## Quick Start (Local Development)

### Prerequisites
- **Node.js v20+** and **npm v10+**
- **MongoDB** (Local `mongod`, MongoDB Atlas URI, or built-in development fallback via `USE_IN_MEMORY_DB=true`)

### 1. Configure & Start Backend
```bash
cd backend
npm install
cp .env.example .env
```
Edit `backend/.env`:
- For local MongoDB or MongoDB Atlas, set `MONGO_URI` and `USE_IN_MEMORY_DB=false`, and set a strong `JWT_SECRET`.
- For zero-config local evaluation without installing MongoDB, set `USE_IN_MEMORY_DB=true` (seeds demo accounts automatically on startup).

Run tests and start the server:
```bash
npm test      # Runs 34 integration tests across 6 suites
npm run dev   # Starts API + Socket.IO on http://localhost:5001
```

### 2. Configure & Start Frontend
```bash
cd frontend
npm install
cp .env.example .env
npm run dev   # Starts Vite app on http://localhost:5173
```

### 3. Seeded Demo Accounts (Dev / Evaluation Only)
When seeded (`npm run seed` or `USE_IN_MEMORY_DB=true`), all demo users share password `Password@123`:
- **Admin / HR:** `aarav.sharma@peoplecore.io`
- **Manager (Engineering):** `ananya.iyer@peoplecore.io`
- **Employee:** `priya.nair@peoplecore.io`

---

## Database & Production Admin Setup

### 1. MongoDB Atlas Setup
1. Create a free M0 cluster in [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a database user with read/write privileges and allow your Render server IPs (or `0.0.0.0/0` in Network Access if Render uses dynamic outbound IPs).
3. Copy the SRV connection string (`mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/peoplecore_hrms?retryWrites=true&w=majority`).

### 2. Create Initial Production Admin Account
Never ship demo credentials to a real organization. Run the clean admin bootstrap against your `MONGO_URI`:
```bash
cd backend
MONGO_URI="mongodb+srv://..." \
ADMIN_EMAIL="hr.admin@yourcompany.com" \
ADMIN_PASSWORD="YourStrongPassword@2026" \
ADMIN_FIRST_NAME="System" \
ADMIN_LAST_NAME="Admin" \
npm run seed:admin
```
This creates the `People & HR` department, default leave policy, and first `ADMIN` user without inserting sample employees.

*(For academic demo environments, run `npm run seed` instead to populate sample departments, employees, attendance logs, leaves, payslips, and notifications.)*

---

## Deployment Guide

### Backend Deployment (Render)
1. Push repository to GitHub (never commit `.env` files — verified via `.gitignore`).
2. In Render Dashboard, select **New -> Blueprint** (uses `render.yaml`) or **New Web Service**:
   - **Root Directory:** `backend`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/health`
3. Configure Environment Variables in Render:
   - `NODE_ENV=production`
   - `PORT=5001`
   - `USE_IN_MEMORY_DB=false`
   - `MONGO_URI=<your MongoDB Atlas SRV URI>`
   - `JWT_SECRET=<64+ char random hex secret>`
   - `JWT_EXPIRES_IN=7d`
   - `JWT_COOKIE_NAME=hrms_token`
   - `CORS_ORIGIN=https://<your-vercel-domain>.vercel.app`
   - `BCRYPT_SALT_ROUNDS=12`

### Frontend Deployment (Vercel)
1. Import the GitHub repository in **Vercel** and set **Root Directory** to `frontend`.
2. Framework preset: **Vite** (`npm run build` -> `dist`).
3. `frontend/vercel.json` is already included to rewrite client routes to `/index.html` (preventing `404` on browser refresh).
4. Add Environment Variable in Vercel:
   - `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api`
5. Deploy and copy your Vercel URL back into Render's `CORS_ORIGIN` environment variable.

> **Cookie Note on Cross-Site Hosting:** In production, `authService.js` issues cookies with `httpOnly: true`, `secure: true`, `sameSite: 'none'`. If deploying under strict third-party cookie browsers (e.g. Safari ITP across `vercel.app` and `onrender.com`), map both apps under custom subdomains of the same root domain (e.g. `app.yourdomain.com` + `api.yourdomain.com`) or proxy `/api/*` through Vercel rewrites so cookies remain first-party.

---

## Architecture & Academic Documentation

- [Development Plan & Architecture](DEVELOPMENT_PLAN.md)
- [Database Design & ER Diagram](DATABASE_DESIGN.md)
- [REST API & Socket.IO Documentation](API_DOCUMENTATION.md)
- [Academic Project Report (Markdown)](docs/PROJECT_REPORT.md) & [Project Report PDF](docs/PeopleCore_HRMS_Project_Report.pdf)
- [Viva Preparation Notes](docs/VIVA_NOTES.md)
- [Application Screenshots & Capture Checklist](docs/SCREENSHOTS_GUIDE.md)

