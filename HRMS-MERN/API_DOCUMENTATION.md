# PeopleCore HRMS — REST API & Socket.IO Documentation

> **Base URL:** `/api` (Local: `http://localhost:5001/api`)  
> **Authentication:** HttpOnly JWT cookie (`hrms_token`) set automatically on login, with `Authorization: Bearer <token>` header fallback supported by middleware.  
> **Real-time Events:** Socket.IO server attached on the HTTP origin (`notification:new` pushed to `user:<userId>` rooms).

---

## 1. Global Response Envelopes

**Success (`200`, `201`):**
```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": {},
  "meta": {
    "page": 1,
    "limit": 10,
    "total": 25,
    "totalPages": 3
  }
}
```
*(The `meta` object is included on paginated endpoints.)*

**Error (`400`, `401`, `403`, `404`, `409`, `422`, `429`, `500`):**
```json
{
  "success": false,
  "message": "Human-readable summary",
  "code": "VALIDATION_ERROR",
  "errors": [{ "field": "email", "message": "Valid work email is required" }]
}
```

---

## 2. Health Check

- `GET /` — API root status JSON
- `GET /api/health` — Returns `{ success: true, message: "PeopleCore HRMS API is healthy", environment }`

---

## 3. Authentication & Security (`/api/auth`)

| Method | Endpoint | Access | Rate Limit | Description |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Public | `authRateLimiter` (25 req/15m) | Verifies credentials, sets `HttpOnly` JWT cookie, returns `{ user, employee }` |
| `POST` | `/api/auth/register` | `ADMIN` | Standard | Admin-only user + employee account provisioning |
| `POST` | `/api/auth/logout` | Public | Standard | Clears JWT cookie (`hrms_token`) |
| `GET` | `/api/auth/me` | Authenticated | Standard | Returns current user, linked employee profile, and `hasDirectReports` |
| `POST` | `/api/auth/forgot-password` | Public | `authRateLimiter` | Generates SHA-256 hashed single-use reset token (15m TTL) |
| `POST` | `/api/auth/reset-password` | Public | `authRateLimiter` | Resets password, increments `tokenVersion` to invalidate older JWTs |
| `PATCH` | `/api/auth/change-password` | Authenticated | Standard | Updates password after verifying current password |

---

## 4. Employee Management (`/api/employees`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/employees/me` | Authenticated | Retrieve signed-in employee's complete profile (including own salary structure) |
| `PATCH` | `/api/employees/me` | Authenticated | Zod-validated self-service update of personal contact, address, avatar URL, and emergency contact |
| `GET` | `/api/employees/admin-overview` | `ADMIN` | Summary count of employees |
| `GET` | `/api/employees` | `ADMIN`, `MANAGER` | Search (`search`), filter (`departmentId`, `status`), sort (`sortBy`, `sortOrder`), paginate (`page`, `limit`). Managers see assigned team only |
| `POST` | `/api/employees` | `ADMIN` | Atomically creates `User` + `Employee` with unique `EMP-XXXX` code and `salaryStructure` |
| `GET` | `/api/employees/:id` | `ADMIN`, Team `MANAGER`, Self | Detailed employee profile (`salaryStructure` & `bankDetails` exposed only to `ADMIN` or Self) |
| `PUT` / `PATCH` | `/api/employees/:id` | `ADMIN` | Update employee profile, role, department, manager, status, and compensation structure |
| `DELETE` | `/api/employees/:id` | `ADMIN` | Safely deactivates (`TERMINATED`) if attendance/leave/payroll/direct-reports exist; deletes if clean |

---

## 5. Department Management (`/api/departments`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/departments` | Authenticated | Lists departments with aggregated `employeeCount`, `headId`, search & status filters |
| `POST` | `/api/departments` | `ADMIN` | Creates department with unique code & optional department head |
| `GET` | `/api/departments/:id` | Authenticated | Department detail including assigned employees list |
| `PUT` / `PATCH` | `/api/departments/:id` | `ADMIN` | Updates department metadata, manager/head, or active status |
| `DELETE` | `/api/departments/:id` | `ADMIN` | Safely deactivates if employees belong to the department |

---

## 6. Attendance Management (`/api/attendance`)

Timezone normalization strategy: **Asia/Kolkata (`IST`)** for daily boundary alignment.

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/attendance/checkin` | Authenticated | Records check-in timestamp; detects `LATE` after shift threshold; blocks duplicates (`409`) |
| `POST` | `/api/attendance/checkout` | Authenticated | Records check-out timestamp; calculates real `workHours`; prevents checkout without check-in (`400`) |
| `GET` | `/api/attendance/my` | Authenticated | Monthly calendar data, summary metrics, and personal attendance history |
| `GET` | `/api/attendance/reports/monthly` | `ADMIN`, `MANAGER` | Aggregated monthly attendance stats (Managers scoped to direct team) |
| `GET` | `/api/attendance` | `ADMIN`, `MANAGER` | Organization or team attendance logs filtered by date, employee, department, or status |
| `POST` | `/api/attendance/manual` | `ADMIN` | Manual attendance entry / regularization override |
| `GET` | `/api/attendance/:id` | `ADMIN`, Team `MANAGER`, Self | Single attendance record inspection with RBAC check |

---

## 7. Leave Management (`/api/leaves`)

Workflow state machine: `PENDING -> APPROVED | REJECTED | CANCELLED`.

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/leaves/my` | Authenticated | Own leave history + current `CASUAL`, `SICK`, `EARNED` balances |
| `GET` | `/api/leaves/calendar` | Authenticated | Approved leave calendar (team-scoped for Manager/Employee, org-wide for Admin) |
| `GET` | `/api/leaves/policy` | Authenticated | Active leave policy (past-date rules, weekend exclusion, default quotas) |
| `PUT` | `/api/leaves/policy` | `ADMIN` | Configure leave policy settings |
| `PUT` | `/api/leaves/balances/:employeeId` | `ADMIN` | Adjust an employee's leave balance quotas |
| `GET` | `/api/leaves` | `ADMIN`, `MANAGER` | List leave requests with status/type/department filters |
| `POST` | `/api/leaves` | Authenticated | Submit leave request (checks date order, past-date policy, overlap, and sufficient balance) |
| `GET` | `/api/leaves/:id` | `ADMIN`, Team `MANAGER`, Self | Leave details and approval audit trail |
| `PUT` `/api/leaves/:id/status` (alias `PATCH /:id/review`) | `ADMIN`, Team `MANAGER` | Approve or reject pending leave (prevents self-approval, requires rejection remarks, updates balance & attendance on approval, triggers notification) |
| `PUT` | `/api/leaves/:id/cancel` | Self / `ADMIN` | Cancels eligible request and refunds balance if previously approved |

---

## 8. Payroll Management (`/api/payroll`)

Formula verified server-side: `grossPay = basic + hra + travelAllowance + otherAllowances + bonus`, `totalDeductions = taxDeduction + pfDeduction + otherDeductions`, `netPay = grossPay - totalDeductions`.

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/payroll/my` (alias `/api/payroll/me`) | Authenticated | Personal published (`PROCESSED`/`PAID`) payslips and salary structure summary |
| `GET` | `/api/payroll/structures` | `ADMIN` | List employee compensation structures |
| `PUT` | `/api/payroll/salary-structure/:employeeId` | `ADMIN` | Configure employee salary components |
| `GET` | `/api/payroll` | `ADMIN` | List generated payroll runs filtered by month, year, status, or department |
| `POST` | `/api/payroll/generate` | `ADMIN` | Generates immutable monthly payroll snapshots, prevents duplicate `(employeeId, month, year)`, emits payroll notifications |
| `PUT` | `/api/payroll/:id` | `ADMIN` | Adjust bonus on `DRAFT` payroll or transition status (`DRAFT -> PROCESSED -> PAID`) |
| `GET` | `/api/payroll/:id` | `ADMIN` or Owner | Individual payroll record detail |
| `GET` | `/api/payroll/:id/slip` | `ADMIN` or Owner | Generates downloadable corporate binary PDF payslip (`application/pdf` via `pdfkit`) |

---

## 9. Dashboard & Analytics (`/api/dashboard`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/dashboard/summary` | Authenticated | Role-specific MongoDB aggregation summary (`ADMIN`, `MANAGER`, or `EMPLOYEE`) powering KPI cards & Recharts visualizations |

---

## 10. Notifications (`/api/notifications`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/notifications` | Authenticated | Returns paginated notifications + `unreadCount` for current user |
| `PATCH` / `PUT` | `/api/notifications/:id/read` | Authenticated (Owner) | Marks a notification as read |
| `PATCH` / `PUT` | `/api/notifications/read-all` | Authenticated | Marks all user notifications as read |
| `DELETE` | `/api/notifications/:id` | Authenticated (Owner) | Deletes a notification |
| `POST` | `/api/notifications/announcements` | `ADMIN` | Broadcasts an HR announcement to all active users (persisted in MongoDB + pushed live via Socket.IO) |

---

## 11. Reports & CSV Exports (`/api/reports`)

All report endpoints accept `?format=csv` for direct CSV file download alongside JSON responses.

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/reports/employees` | `ADMIN`, `MANAGER` | Workforce directory report (Managers scoped to team) |
| `GET` | `/api/reports/departments` | `ADMIN`, `MANAGER` | Department headcount and status breakdown |
| `GET` | `/api/reports/attendance` | `ADMIN`, `MANAGER` | Attendance summary & daily hours report with date/department filters |
| `GET` | `/api/reports/leaves` | `ADMIN`, `MANAGER` | Leave requests & balance report with date/status filters |
| `GET` | `/api/reports/payroll` | `ADMIN` | Compensation & monthly payroll disbursement report (strictly blocked `403` for non-Admins) |
