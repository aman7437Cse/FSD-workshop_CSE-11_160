# PeopleCore HRMS — Final Project Report

**Project Title:** PeopleCore HRMS — Role-Based Enterprise Human Resource Management System  
**Technology Stack:** MongoDB, Express.js, React 19 (Vite + Tailwind CSS + Recharts), Node.js, Socket.IO, PDFKit  
**Roles Supported:** Admin / HR (`ADMIN`), Manager (`MANAGER`), Employee (`EMPLOYEE`)

---

## 1. Abstract
PeopleCore HRMS is a full-stack Human Resource Management System built on the MERN stack to digitize and automate core workforce operations: employee onboarding, department hierarchy, daily attendance tracking (`Asia/Kolkata` timezone), leave approval workflows, monthly payroll generation with PDF payslips, analytics dashboards, CSV reporting, and real-time notifications. Every business permission is strictly enforced on the Express backend via JWT cookies and role/team-scoping middleware rather than relying solely on frontend route hiding.

---

## 2. System Architecture
- **Presentation Tier (`frontend/`):** React 19 SPA bundled with Vite, styled with Tailwind CSS, using React Router DOM v7 (`ProtectedRoute`, `RoleGuard`), Axios (`withCredentials: true`), React Hook Form, Lucide React, Recharts, and `socket.io-client`.
- **Application Tier (`backend/`):** Node.js + Express 5 layered as **Routes -> Validation Middleware (Zod) -> Controllers -> Services -> Mongoose Models**. Cross-cutting protections include Helmet HTTP headers, strict CORS origin allowlisting, `express-rate-limit` on authentication endpoints, `trust proxy` configuration for reverse-proxy hosting, and centralized error normalization (`ApiError` + `errorHandler`).
- **Real-Time Tier (`Socket.IO`):** Attached to Node's HTTP server; authenticates connections via JWT cookie handshake and pushes `notification:new` events directly into `user:<id>` rooms.
- **Database Tier (`MongoDB`):** 8 Mongoose models (`User`, `Employee`, `Department`, `Attendance`, `Leave`, `LeavePolicy`, `Payroll`, `Notification`) using references, compound unique indexes, schema validations, and `select: false` projections for secrets and salary data.

---

## 3. Modules Implemented
1. **Authentication & Security:** Login, Admin-only registration, HttpOnly JWT cookie sessions, logout, forgot/reset password via SHA-256 hashed tokens, password change, and `tokenVersion` revocation.
2. **Employee Management:** Paginated/searchable/filterable employee directory, unique `EMP-XXXX` IDs, manager assignment, sensitive compensation privacy, self-service contact profile updates (`PATCH /api/employees/me`), and safe deactivation when historical records exist.
3. **Department Management:** Create/edit/deactivate departments, assign department heads, compute live headcounts via MongoDB aggregation, and drill down into department rosters.
4. **Attendance Management:** IST calendar normalization (`Asia/Kolkata`), real-time check-in/check-out, duplicate check-in prevention, automatic working hours and late/half-day detection, monthly calendar UI, and Admin/Manager monthly reports.
5. **Leave Management:** Casual, Sick, and Earned leave types governed by `LeavePolicy`, overlap checks, sufficient-balance validation, Manager approval/rejection with remarks, self-approval block, audit log, and cancellation refunds.
6. **Payroll Management:** Configurable earnings and deductions (`Basic`, `HRA`, `Travel`, `Other Allowances`, `Tax`, `PF`, `Other Deductions`), server-verified formula (`Net = Gross - Deductions`), duplicate-run lock per `(employeeId, month, year)`, immutable monthly payroll snapshots, and downloadable PDF payslips via `pdfkit`.
7. **Analytics Dashboards, Reports & Notifications:** Role-tailored live dashboards (Admin KPIs + 5 Recharts charts, Manager team insights & calendar, Employee summary), 5 filterable reports with CSV download, and persistent + live Socket.IO notifications including Admin HR announcements.

---

## 4. Verification Summary
- **Automated Integration Suite (`npm test`):** `34/34` passing integration tests across `6` test suites covering auth/RBAC, employee/department CRUD, attendance IST boundaries, leave workflows, payroll calculations/PDF generation, and dashboards/notifications/reports.
- **Frontend Static Audit (`npm run lint && npm run build`):** `0` lint errors and clean Vite production bundle (`dist/`).
- **Live Server Verification (`http://localhost:5001` & `http://localhost:5173`):** Verified Admin, Manager, and Employee sessions end-to-end including RBAC `403` denials, binary PDF slip output (`%PDF-`), CSV report export, and live dashboard aggregations.

---

## 5. Known Limitations & Future Scope
- **Email Transport in Development:** Forgot-password reset links are logged/returned cleanly without requiring an external SMTP server; connecting Nodemailer/Resend is recommended before sending real organization reset emails.
- **Cross-Site Cookie Hosting:** In production across separate domains (e.g., `vercel.app` and `onrender.com`), strict third-party cookie browsers (Safari ITP) require placing frontend and backend under subdomains of the same root domain or proxying `/api/*` via Vercel rewrites.
- **Static Statutory Formulas:** Tax and PF deductions are intentionally modeled as administrator-configurable inputs rather than hardcoded statutory slabs; integrating annual tax-regime slabs can be added as a future enhancement.

