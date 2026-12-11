# PeopleCore HRMS — College Viva Preparation Notes

This guide summarizes how **PeopleCore HRMS** works under the hood so you can explain every architectural decision confidently during your college project viva.

---

## 1. Quick Elevator Pitch (30-Second Summary)
> "PeopleCore HRMS is a full-stack **MERN** (MongoDB, Express, React, Node.js) Human Resource Management System with **3-tier Role-Based Access Control** (`Admin / HR`, `Manager`, `Employee`). It covers authentication, employee and department management, IST-normalized attendance check-in/out, leave workflows with balance protection, server-side payroll computation with downloadable `PDFKit` salary slips, MongoDB-aggregated Recharts dashboards, CSV reports, and real-time `Socket.IO` notifications."

---

## 2. Core Architecture Questions & Answers

### Q1. Why separate `frontend/` and `backend/` into MVC + Service layers?
- **Separation of concerns:** Controllers (`src/controllers/`) only handle HTTP parsing (`req.body`, `req.params`) and formatted responses (`sendSuccess`). Business rules live in Services (`src/services/`), database definitions in Models (`src/models/`), and input checks in Validators (`src/validators/` using `zod`).
- **Benefits:** Easy unit/integration testing, clean code reuse (e.g., `notificationService.createAndEmitNotification` is shared by leave approvals, payroll generation, and HR announcements), and easier maintenance.

### Q2. Why store JWT in an `HttpOnly` cookie instead of `localStorage`?
- **XSS protection:** JavaScript running in the browser (`document.cookie` or `localStorage.getItem`) **cannot read** an `HttpOnly` cookie. If a malicious script ever runs in the browser, it cannot steal the JWT token.
- **How frontend persistence works without `localStorage` roles:** On page load, `AuthContext` calls `GET /api/auth/me` with `withCredentials: true`. The backend verifies the signed JWT cookie, looks up the live `User` in MongoDB, and returns the authoritative role (`ADMIN`, `MANAGER`, or `EMPLOYEE`).
- **Session revocation:** `User` stores `tokenVersion` and `passwordChangedAt`. When a password resets, `tokenVersion` increments so previously issued JWTs immediately fail in `authMiddleware.js`.

### Q3. How did you normalize the MongoDB database and avoid unnecessary duplication?
- **`users` vs `employees` (1:1):** `users` holds auth/security fields (`email`, `passwordHash`, `role`, `isActive`). `employees` holds HR profile fields (`employeeCode`, `departmentId`, `managerId`, `salaryStructure`, `leaveBalances`) linked via `userId`. Email and role are never duplicated on `employees`.
- **`departments`:** Never stores a manual `employeeCount` integer that can drift out of sync; counts are computed live using MongoDB `$lookup` / aggregation.
- **`payroll` snapshots (Intentional Exception):** Payroll **does** store a snapshot of `earnings` (`basic`, `hra`, `travelAllowance`, `otherAllowances`, `bonus`) and `deductions` (`taxDeduction`, `pfDeduction`, `otherDeductions`) for each `(employeeId, month, year)` compound unique index. Why? Because if an employee gets a salary raise in June, their April payslip PDF must still show what they were actually paid in April.

### Q4. How does Role-Based Access Control (RBAC) work?
1. **Route-level guard:** `authorize(ROLES.ADMIN)` or `authorize(ROLES.ADMIN, ROLES.MANAGER)` blocks unauthorized roles with `403 FORBIDDEN`.
2. **Record-level / Team-scoping guard:**
   - A `MANAGER` calling `/api/employees` or `/api/leaves` only receives records where `employee.managerId === req.employee._id`. Calling another team member's ID returns `403`.
   - An `EMPLOYEE` can only read their own attendance, leaves, notifications, and published (`PROCESSED`/`PAID`) payslips (`DRAFT` payslips stay hidden until Admin publishes them).
3. **Field-level privacy:** `User.passwordHash`, `Employee.salaryStructure`, and `Employee.bankDetails` use Mongoose `select: false` so general queries never accidentally leak salaries or password hashes.

### Q5. How does Attendance handle timezones and edge cases?
- Server timestamps are stored in UTC, while daily calendar keys (`YYYY-MM-DD`) and shift thresholds (`10:15 AM IST` -> `LATE`) are normalized using `Asia/Kolkata` (`Intl.DateTimeFormat`).
- A compound unique index `(employeeId, date)` in MongoDB guarantees an employee can never have two attendance documents for the same day.
- `checkout` verifies an open check-in exists (`400 Bad Request` otherwise) and calculates real `workHours` from `(checkOut - checkIn) / 3600000`. If working hours are `< 4` hours, status updates to `HALF_DAY`.

### Q6. How do you prevent leave bugs (double deduction, self-approval, overlap)?
- **Start <= End & Past-date check:** Validated against `LeavePolicy` before saving.
- **Overlap prevention:** Checks existing `PENDING` or `APPROVED` leaves whose `[startDate, endDate]` intersects the requested range.
- **Self-approval block:** Even a Manager or Admin cannot approve/reject their own leave if another reviewer is required (`employeeId === reviewerEmployeeId` is blocked in `leaveService`).
- **Atomic workflow:** Only `PENDING -> APPROVED` deducts from `employee.leaveBalances[type]` and auto-creates `ON_LEAVE` attendance records. Attempting to approve an already-approved leave returns `409 Conflict` / invalid state transition, preventing double deduction. Cancelling an `APPROVED` leave refunds the balance.

### Q7. How are Payroll and PDF salary slips handled?
- **Server-side calculation only:** Frontend cannot send pre-computed `grossPay` or `netPay`; the backend computes `Gross = Basic + HRA + Travel + OtherAllowances + Bonus` and `Net = Gross - Deductions`.
- **Duplicate protection:** Compound unique index `{ employeeId: 1, month: 1, year: 1 }` prevents paying someone twice for the same month.
- **PDF generation:** `payrollPdfService.js` streams a real corporate PDF (`%PDF-1.x`, earnings/deductions table, employee details, net pay in INR) directly to the browser using `pdfkit`.

### Q8. How do real-time notifications work?
- `server.js` wraps Express in Node's `http.createServer` and attaches `Socket.IO` (`socketServer.js`).
- On WebSocket handshake, `Socket.IO` parses the `hrms_token` cookie, verifies the JWT, and joins the socket to `user:<userId>`.
- When a leave is submitted/reviewed, payroll runs, or Admin posts an HR announcement, `notificationService.js` writes the `Notification` to MongoDB **and** emits `notification:new` to that recipient's room. React's `NotificationContext` updates the unread bell badge and displays a live toast immediately.

---

## 3. Useful Demo Walkthrough Order for Presentation
1. Show **MongoDB schemas & RBAC middleware** (`backend/src/models/`, `roleMiddleware.js`).
2. Log in as **Admin** (`aarav.sharma@peoplecore.io` / `Password@123`): show Dashboard KPIs + 5 Recharts analytics, post a live HR announcement, generate a monthly payroll run, and download a PDF payslip.
3. Log in as **Manager** (`ananya.iyer@peoplecore.io`): show team-scoped Dashboard, approve Priya's pending Earned Leave, and show `/payroll` redirects to `/unauthorized`.
4. Log in as **Employee** (`priya.nair@peoplecore.io`): show the live notification arriving from the approval, perform Check-In on Attendance, apply for leave, and download her PDF payslip.

