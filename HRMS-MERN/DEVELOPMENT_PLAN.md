# HRMS Master Development Plan & System Architecture

> **Phase 0 Deliverable** — Production-quality, role-based Human Resource Management System (MERN Stack).
> **Workspace:** `/Users/amangupta7437/Documents/Project webd`

---

## 1. System Overview & Core Technology Stack

This HRMS application is architected as a decoupled, scalable **MERN** monorepo (`backend/` + `frontend/`) enforcing strict backend-first security, clean MVC + Service layering, centralized validation and error handling, and reusable role-aware UI components.

### Technology Stack
- **Frontend:**
  - React.js + Vite
  - React Router DOM (v6+)
  - Tailwind CSS
  - Axios (centralized client with JWT request interceptor & 401 response handling)
  - Lucide React (consistent UI iconography)
  - Recharts (responsive analytics & dashboard charts)
  - React Hook Form (performant form state & client-side validation)
- **Backend:**
  - Node.js (v20+ / v24 verified) + Express.js
  - MongoDB + Mongoose ODM
  - `jsonwebtoken` (JWT Bearer authentication)
  - `bcrypt` (salted password hashing)
  - `zod` (strict schema-based request body/query/param validation)
  - `helmet`, `cors`, `morgan`, `express-rate-limit` (security & observability)
  - `dotenv` (environment-based configuration — zero hardcoded secrets)

### Covered Modules (7 Core + Supporting Notifications)
1. **Authentication & Authorization**
2. **Employee Management**
3. **Department Management**
4. **Attendance Management**
5. **Leave Management**
6. **Payroll Management**
7. **Dashboard & Reports**
8. **Notifications** *(supporting event-driven alerts for Leave & Payroll workflows)*

---

## 2. Detailed Project Folder Structure

```text
Project webd/
├── DEVELOPMENT_PLAN.md
├── DATABASE_DESIGN.md
├── API_DOCUMENTATION.md
├── .gitignore
├── README.md
│
├── backend/
│   ├── package.json
│   ├── .env.example
│   ├── server.js                         # Entry point: connects DB & starts HTTP server
│   └── src/
│       ├── app.js                        # Express app setup, security middleware, routes, error handler
│       ├── config/
│       │   ├── env.js                    # Validates & exports required environment variables
│       │   ├── db.js                     # Mongoose connection manager & graceful shutdown
│       │   └── constants.js              # Roles, statuses, leave defaults, work-hour thresholds
│       ├── models/
│       │   ├── User.js                   # Auth identity, credentials, role, active state
│       │   ├── Employee.js               # HR profile, department, manager, salaryStructure, leaveBalances
│       │   ├── Department.js             # Department metadata & department head reference
│       │   ├── Attendance.js             # Daily check-in/out, workHours, status
│       │   ├── Leave.js                  # Leave applications, review audit, type & dates
│       │   ├── Payroll.js                # Monthly immutable payslip snapshot & payment state
│       │   └── Notification.js           # User-targeted system/workflow notifications
│       ├── middleware/
│       │   ├── asyncHandler.js           # Eliminates repetitive try/catch in controllers
│       │   ├── authMiddleware.js         # Verifies JWT, loads User & Employee onto req
│       │   ├── roleMiddleware.js         # authorize(...roles) & resource-scope helpers
│       │   ├── validateMiddleware.js     # Zod schema validation for body, query, and params
│       │   └── errorMiddleware.js        # 404 handler + centralized error serializer
│       ├── validators/
│       │   ├── authValidator.js
│       │   ├── employeeValidator.js
│       │   ├── departmentValidator.js
│       │   ├── attendanceValidator.js
│       │   ├── leaveValidator.js
│       │   ├── payrollValidator.js
│       │   └── reportValidator.js
│       ├── services/
│       │   ├── authService.js            # Login verification, password hashing/change
│       │   ├── employeeService.js        # Atomic User+Employee onboarding, scoped queries, field sanitization
│       │   ├── departmentService.js      # CRUD + headcount aggregation & safe deletion checks
│       │   ├── attendanceService.js      # Check-in/out calculations, duplicate guards, manual overrides
│       │   ├── leaveService.js           # Overlap detection, balance verification, approval/refund atomicity
│       │   ├── payrollService.js         # Monthly salary computation from attendance/leaves & status flow
│       │   ├── dashboardService.js       # Role-specific KPIs & chart series aggregation
│       │   ├── reportService.js          # Aggregated reports & CSV export generation
│       │   └── notificationService.js    # Internal helper to create & dispatch notifications
│       ├── controllers/
│       │   ├── authController.js
│       │   ├── employeeController.js
│       │   ├── departmentController.js
│       │   ├── attendanceController.js
│       │   ├── leaveController.js
│       │   ├── payrollController.js
│       │   ├── dashboardController.js
│       │   ├── reportController.js
│       │   └── notificationController.js
│       ├── routes/
│       │   ├── index.js                  # Mounts all module routers under /api/v1
│       │   ├── authRoutes.js
│       │   ├── employeeRoutes.js
│       │   ├── departmentRoutes.js
│       │   ├── attendanceRoutes.js
│       │   ├── leaveRoutes.js
│       │   ├── payrollRoutes.js
│       │   ├── dashboardRoutes.js
│       │   ├── reportRoutes.js
│       │   └── notificationRoutes.js
│       ├── utils/
│       │   ├── ApiError.js               # Operational error class with statusCode & error code
│       │   ├── ApiResponse.js            # Consistent response envelope helper
│       │   ├── dateUtils.js              # UTC day normalization, business days, month ranges
│       │   ├── csvUtils.js               # Safe CSV serialization for downloadable reports
│       │   └── pagination.js             # Query parsing for page, limit, sort, search
│       └── seeds/
│           └── seedData.js               # Realistic demo data: Admin, Managers, Employees, Depts, Attendance, Leaves, Payroll
│
└── frontend/
    ├── package.json
    ├── index.html
    ├── vite.config.js
    ├── tailwind.config.js
    ├── postcss.config.js
    ├── .env.example
    └── src/
        ├── main.jsx
        ├── App.jsx
        ├── index.css
        ├── api/
        │   ├── axiosInstance.js          # Base URL, Bearer token injection, 401 auto-logout
        │   ├── authApi.js
        │   ├── employeeApi.js
        │   ├── departmentApi.js
        │   ├── attendanceApi.js
        │   ├── leaveApi.js
        │   ├── payrollApi.js
        │   ├── dashboardApi.js
        │   ├── reportApi.js
        │   └── notificationApi.js
        ├── context/
        │   ├── AuthContext.jsx           # Authenticated user/employee state, login/logout, hydration
        │   └── ToastContext.jsx          # Global success/error toast notifications
        ├── hooks/
        │   ├── useAuth.js
        │   ├── useToast.js
        │   ├── useDebounce.js
        │   └── usePagination.js
        ├── utils/
        │   ├── constants.js              # Role enums, status colors, leave types
        │   ├── permissions.js            # UI visibility helpers (mirrors backend RBAC)
        │   └── formatters.js             # Currency, date, work-hour, and badge formatters
        ├── components/
        │   ├── common/
        │   │   ├── ProtectedRoute.jsx    # Redirects unauthenticated users to /login
        │   │   ├── RoleGuard.jsx         # Enforces route/UI role restrictions -> /unauthorized
        │   │   ├── Button.jsx
        │   │   ├── Input.jsx
        │   │   ├── Select.jsx
        │   │   ├── Textarea.jsx
        │   │   ├── Modal.jsx
        │   │   ├── ConfirmDialog.jsx
        │   │   ├── DataTable.jsx         # Reusable sortable/paginated table with loading/empty states
        │   │   ├── Pagination.jsx
        │   │   ├── Badge.jsx
        │   │   ├── Card.jsx
        │   │   ├── StatCard.jsx
        │   │   ├── Loader.jsx
        │   │   └── EmptyState.jsx
        │   ├── layout/
        │   │   ├── AppLayout.jsx         # Responsive shell: Sidebar + Navbar + Outlet
        │   │   ├── Sidebar.jsx           # Role-filtered navigation links
        │   │   ├── Navbar.jsx            # Page title, NotificationBell, user menu
        │   │   └── NotificationBell.jsx  # Dropdown showing unread alerts + mark-read actions
        │   └── charts/
        │       ├── AttendanceTrendChart.jsx
        │       ├── DepartmentHeadcountChart.jsx
        │       ├── LeaveDistributionChart.jsx
        │       └── PayrollSummaryChart.jsx
        ├── pages/
        │   ├── auth/
        │   │   ├── LoginPage.jsx
        │   │   └── UnauthorizedPage.jsx
        │   ├── dashboard/
        │   │   ├── DashboardPage.jsx     # Dispatches role-specific dashboard views
        │   │   ├── AdminDashboard.jsx
        │   │   ├── ManagerDashboard.jsx
        │   │   └── EmployeeDashboard.jsx
        │   ├── employees/
        │   │   ├── EmployeesListPage.jsx
        │   │   ├── EmployeeDetailPage.jsx
        │   │   ├── EmployeeFormModal.jsx
        │   │   └── ProfilePage.jsx
        │   ├── departments/
        │   │   ├── DepartmentsPage.jsx
        │   │   ├── DepartmentFormModal.jsx
        │   │   └── DepartmentDetailModal.jsx
        │   ├── attendance/
        │   │   ├── AttendancePage.jsx    # Tabs: My Attendance | Team Attendance | Org Attendance
        │   │   ├── CheckInOutCard.jsx
        │   │   └── ManualAttendanceModal.jsx
        │   ├── leaves/
        │   │   ├── LeavesPage.jsx        # Tabs: My Leaves | Team Approvals | All Leaves
        │   │   ├── ApplyLeaveModal.jsx
        │   │   └── LeaveReviewModal.jsx
        │   ├── payroll/
        │   │   ├── PayrollPage.jsx       # Tabs: My Payslips | Payroll Management (Admin)
        │   │   ├── GeneratePayrollModal.jsx
        │   │   ├── EditPayrollModal.jsx
        │   │   └── PayslipModal.jsx      # Printable/detailed payslip breakdown
        │   └── reports/
        │       └── ReportsPage.jsx       # Interactive filters, charts, summary tables & CSV export
        └── routes/
            └── AppRoutes.jsx
```

---

## 3. Backend Architecture & Cross-Cutting Design

### 3.1 Layered MVC + Service Architecture
1. **Routes (`src/routes/`)**: Define HTTP verb, path, `protect`, `authorize(...)`, `validate(...)`, and controller method. Zero business logic.
2. **Middleware (`src/middleware/`)**:
   - `protect` (`authMiddleware.js`): Extracts `Authorization: Bearer <token>`, verifies signature with `env.JWT_SECRET`, fetches `User` (verifying `isActive: true` and checking `passwordChangedAt`), and loads the linked `Employee` document (`req.user` and `req.employee`).
   - `authorize(...roles)` (`roleMiddleware.js`): Rejects requests with `403 Forbidden` if `req.user.role` is not in `allowedRoles`.
   - `validateRequest(schema)` (`validateMiddleware.js`): Validates `req.body`, `req.query`, and `req.params` via Zod, throwing a structured `422 Unprocessable Entity` with field-level error messages.
3. **Controllers (`src/controllers/`)**: Parse validated inputs, pass `req.user` / `req.employee` context to the service layer, and return uniform `ApiResponse` JSON payloads.
4. **Services (`src/services/`)**: Hold all domain logic, Mongoose queries/aggregations, ownership checks, cross-module coordination (e.g., Leave approval triggering Notification + Attendance sync; Payroll reading Attendance & Leaves), and field-level data redaction.
5. **Models (`src/models/`)**: Define strict Mongoose schemas, refs, indexes, enums, and schema-level invariants.

### 3.2 Standardized API Response Structure
- **Success Response:**
  ```json
  {
    "success": true,
    "message": "Employees retrieved successfully",
    "data": { ... },
    "meta": {
      "page": 1,
      "limit": 10,
      "total": 42,
      "totalPages": 5
    }
  }
  ```
- **Error Response:**
  ```json
  {
    "success": false,
    "message": "Validation failed",
    "code": "VALIDATION_ERROR",
    "errors": [
      { "field": "endDate", "message": "End date cannot be earlier than start date" }
    ]
  }
  ```

### 3.3 Centralized Error Handling
`errorMiddleware.js` catches all errors forwarded via `asyncHandler` and normalizes:
- Custom `ApiError` instances (400, 401, 403, 404, 409, 422)
- Mongoose `CastError` -> `400 Bad Request` (`Invalid resource identifier`)
- Mongoose duplicate key error (`code === 11000`) -> `409 Conflict` (identifies duplicate field)
- Mongoose `ValidationError` -> `422 Unprocessable Entity`
- JWT `JsonWebTokenError` / `TokenExpiredError` -> `401 Unauthorized`
- Unhandled errors -> `500 Internal Server Error` (stack trace included only when `NODE_ENV === 'development'`)

### 3.4 Sensitive Data Protection & Security Controls
- Passwords hashed with `bcrypt` (cost factor `12`). `User.passwordHash` has `select: false`.
- `Employee.salaryStructure` and `Employee.bankDetails` are excluded by default (`select: false` or explicitly omitted) and only returned to:
  1. `ADMIN` users, or
  2. The owning `EMPLOYEE` / `MANAGER` for **their own** record (`/employees/me`, `/payroll/me`, `/payroll/:id` for own ID).
- **Managers cannot view salaries, bank details, or payslips of their team members**, nor can they access employees outside their direct reporting tree (`employee.managerId === req.employee._id`).
- All secrets (`MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CORS_ORIGIN`, `PORT`) are loaded strictly from environment variables via `src/config/env.js`, which fails fast on startup if required variables are missing.

---

## 4. Role-Permission Mapping (RBAC + Scope Rules)

Roles:
- **`ADMIN`** (Admin / HR)
- **`MANAGER`** (Department / Team Manager)
- **`EMPLOYEE`** (Standard Employee)

> **Critical Rule:** Every permission below is enforced on the **backend** via `protect`, `authorize()`, and service-layer ownership/team-scope checks. Frontend guards only improve UX and never act as a security boundary.

| Module | Capability / Action | `ADMIN` | `MANAGER` | `EMPLOYEE` | Backend Enforcement Rule |
|---|---|---|---|---|---|
| **Auth** | Login / Logout / Me / Change Password | Allowed | Allowed | Allowed | Requires active `User` (`isActive: true`) |
| **Employees** | Create Employee (+ User account) | Allowed | Denied (403) | Denied (403) | `authorize('ADMIN')` |
| **Employees** | List All Employees | Allowed | Direct Reports Only | Denied (403) | Manager query forcibly filtered by `managerId: req.employee._id` |
| **Employees** | View Employee Detail | All (incl. Salary) | Self (full) / Direct Report (no salary/bank) | Self Only | Service validates ownership or `managerId`; strips `salaryStructure` & `bankDetails` for non-self Managers |
| **Employees** | Update Employee HR/Salary/Status | Allowed | Denied (403) | Denied (403) | `authorize('ADMIN')` |
| **Employees** | Update Own Contact/Emergency Info | Allowed | Allowed | Allowed | `/employees/me` or `:id === self`; whitelisted fields only (`phone`, `address`, `emergencyContact`) |
| **Departments** | List & View Departments | Allowed | Allowed | Allowed | Authenticated users can view org structure & heads |
| **Departments** | Create / Update / Delete Department | Allowed | Denied (403) | Denied (403) | `authorize('ADMIN')`; deletion blocked if active employees exist |
| **Attendance** | Check-In / Check-Out (Self) | Allowed | Allowed | Allowed | Always scoped to `req.employee._id`; max 1 record/UTC day |
| **Attendance** | View Own Attendance | Allowed | Allowed | Allowed | Scoped to `req.employee._id` |
| **Attendance** | View Team Attendance | All | Direct Reports Only | Denied (403) | Manager query restricted to employees where `managerId === req.employee._id` |
| **Attendance** | View All / Manual Entry / Edit | Allowed | Denied (403) | Denied (403) | `authorize('ADMIN')` |
| **Leaves** | Apply for Leave / View Own Leaves | Allowed | Allowed | Allowed | Always scoped to `req.employee._id` |
| **Leaves** | Cancel Own `PENDING` Leave | Allowed | Allowed | Allowed | Ownership verified (`leave.employeeId === req.employee._id`) |
| **Leaves** | View Team Leave Requests | All | Direct Reports Only | Denied (403) | Manager query restricted to direct reports |
| **Leaves** | Approve / Reject Leave Request | All (excl. self if needed, or HR override) | Direct Reports Only (cannot approve own) | Denied (403) | Manager must match `targetEmployee.managerId === req.employee._id` and `targetEmployee._id !== req.employee._id` |
| **Leaves** | View All Org Leaves / Force Cancel Approved | Allowed | Denied (403) | Denied (403) | `authorize('ADMIN')` |
| **Payroll** | Generate / Edit / Process / Mark Paid | Allowed | Denied (403) | Denied (403) | `authorize('ADMIN')` |
| **Payroll** | View All Org Payroll Records | Allowed | Denied (403) | Denied (403) | `authorize('ADMIN')` |
| **Payroll** | View Own `PROCESSED` / `PAID` Payslips | Allowed | Allowed | Allowed | Scoped to `req.employee._id` and `status: { $in: ['PROCESSED', 'PAID'] }` |
| **Dashboard** | Role-Tailored Dashboard KPIs & Charts | Org KPIs | Team KPIs + Personal | Personal KPIs | Backend returns only metrics permitted for `req.user.role` |
| **Reports** | Attendance & Leave Reports (+ CSV) | Org-Wide | Direct Reports Only | Denied (403) | Manager scope enforced in aggregation pipeline |
| **Reports** | Payroll & Headcount Reports (+ CSV) | Allowed | Denied (403) | Denied (403) | `authorize('ADMIN')` |
| **Notifications** | View & Mark Own Notifications Read | Own Only | Own Only | Own Only | Scoped to `recipientId: req.user._id` |

---

## 5. Frontend Page Architecture

### 5.1 Route Map & Access Control

| Route | Page Component | Allowed Roles | Key Interactive Features & Backend Integrations |
|---|---|---|---|
| `/login` | `LoginPage` | Public (redirects if authed) | React Hook Form login, role-agnostic JWT auth, error feedback |
| `/unauthorized` | `UnauthorizedPage` | Authenticated | Clear 403 fallback with navigation back to `/dashboard` |
| `/dashboard` | `DashboardPage` | `ADMIN`, `MANAGER`, `EMPLOYEE` | Role-aware dashboard with Recharts analytics, quick check-in/out widget, pending actions |
| `/profile` | `ProfilePage` | `ADMIN`, `MANAGER`, `EMPLOYEE` | View full permitted profile, leave balances, edit contact/emergency details, change password |
| `/employees` | `EmployeesListPage` | `ADMIN`, `MANAGER` | Search/filter/paginate employees; Admin creates/edits/toggles status; Manager views team |
| `/employees/:id` | `EmployeeDetailPage` | `ADMIN`, `MANAGER` (direct reports) | Detailed employee profile, attendance summary, leave balances; salary tab visible to Admin only |
| `/departments` | `DepartmentsPage` | `ADMIN`, `MANAGER`, `EMPLOYEE` | Directory of departments with headcount & head; Admin CRUD modals |
| `/attendance` | `AttendancePage` | `ADMIN`, `MANAGER`, `EMPLOYEE` | Real-time Check-In/Out, monthly log, Manager team tab, Admin org log + manual correction modal |
| `/leaves` | `LeavesPage` | `ADMIN`, `MANAGER`, `EMPLOYEE` | Balance cards, Apply Leave modal, Cancel action, Manager/Admin approval queue with review modal |
| `/payroll` | `PayrollPage` | `ADMIN`, `MANAGER`, `EMPLOYEE` | Own payslip list + printable Payslip modal; Admin tab for generating, editing, processing, and marking paid |
| `/reports` | `ReportsPage` | `ADMIN`, `MANAGER` | Filterable Attendance/Leave/Payroll/Headcount analytics (Recharts) + real CSV download |

### 5.2 Navigation & State Flow
- **AuthContext**: On app mount, if a JWT exists in `localStorage`, calls `GET /api/v1/auth/me` to hydrate `user` and `employee` state. On `401` from Axios interceptor, clears token and navigates to `/login`.
- **Sidebar**: Dynamically renders links based on `user.role` (`Employees` hidden for `EMPLOYEE`; `Reports` hidden for `EMPLOYEE`; `Payroll` label adapts to `My Payslips` vs `Payroll`).
- **Reusable Patterns**: All forms use `react-hook-form`; all tables use `DataTable` with server-side pagination, search debouncing, loading skeletons, and empty states; all destructive or state-changing actions (reject leave, mark paid, deactivate employee) require `ConfirmDialog` or review modal confirmation and persist immediately to MongoDB.

---

## 6. Module Dependencies

```mermaid
flowchart TD
    Auth["1. Auth & Authorization"] --> Employees["2. Employee Management"]
    Auth --> Notifications["8. Notifications"]
    Departments["3. Department Management"] --> Employees
    Employees --> Departments
    Employees --> Attendance["4. Attendance Management"]
    Employees --> Leaves["5. Leave Management"]
    Leaves --> Attendance
    Leaves --> Notifications
    Employees --> Payroll["6. Payroll Management"]
    Attendance --> Payroll
    Leaves --> Payroll
    Payroll --> Notifications
    Employees --> Dashboard["7. Dashboard & Reports"]
    Departments --> Dashboard
    Attendance --> Dashboard
    Leaves --> Dashboard
    Payroll --> Dashboard
```

### Dependency Breakdown
1. **Authentication & Authorization** (Foundational): Required by all 6 other modules and Notifications.
2. **Department Management**: Depends on Auth; referenced by `Employee.departmentId`. Optionally references `Employee` via `Department.headId`.
3. **Employee Management**: Depends on Auth (`User` 1:1 link) and Departments (`departmentId`), plus self-reference (`managerId`).
4. **Attendance Management**: Depends on Auth and Employees (`employeeId`). Reads approved leaves / updated by approved leaves.
5. **Leave Management**: Depends on Auth and Employees (`employeeId`, `managerId` for approval routing, `leaveBalances`). Writes to Notifications on apply/approve/reject and syncs `ON_LEAVE` attendance records for approved dates.
6. **Payroll Management**: Depends on Auth, Employees (`salaryStructure`), Attendance (`presentDays`, `HALF_DAY` counts), and Leaves (`paidLeaveDays`, `unpaidLeaveDays`). Triggers Notifications on processing/payment.
7. **Dashboard & Reports**: Read-only aggregation layer depending on Employees, Departments, Attendance, Leaves, and Payroll, strictly scoped by `req.user.role`.

---

## 7. Phased Implementation Plan

### Phase 1 — Backend Core, Config, Auth & Database Foundation
- Initialize `backend/` (`package.json`, `.env.example`, `env.js`, `db.js`, `constants.js`, `ApiError`, `ApiResponse`, `errorMiddleware`, `validateMiddleware`).
- Implement all 7 Mongoose models (`User`, `Employee`, `Department`, `Attendance`, `Leave`, `Payroll`, `Notification`).
- Implement Authentication (`POST /auth/login`, `GET /auth/me`, `PATCH /auth/change-password`, `POST /auth/logout`) + `protect` and `authorize` middleware.
- Initialize `frontend/` (Vite + React + Tailwind CSS + React Router + Axios + `AuthContext` + `ToastContext` + `AppLayout` + `LoginPage` + common UI primitives).

### Phase 2 — Department & Employee Management Modules
- Backend CRUD, department headcount aggregation, atomic `User` + `Employee` creation, Manager team scoping, salary field redaction, and self-service profile updates.
- Frontend `DepartmentsPage`, `EmployeesListPage`, `EmployeeDetailPage`, `EmployeeFormModal`, and `ProfilePage`.

### Phase 3 — Attendance, Leave Management & Notifications
- Backend check-in/check-out with UTC date normalization & work-hour calculation, manual attendance overrides, leave overlap validation, atomic leave balance deduction/refund, manager approval routing, and in-app notifications.
- Frontend `AttendancePage`, `LeavesPage`, `ApplyLeaveModal`, `LeaveReviewModal`, and `NotificationBell`.

### Phase 4 — Payroll Management Module
- Backend monthly payroll generation engine (prorating unpaid leaves, computing earnings/deductions/netPay), draft adjustment, `PROCESSED`/`PAID` transitions, and employee payslip isolation.
- Frontend `PayrollPage`, `GeneratePayrollModal`, `EditPayrollModal`, and printable `PayslipModal`.

### Phase 5 — Dashboard & Reports Module
- Backend role-scoped KPI & Recharts data endpoints (`/dashboard/summary`) and filterable JSON/CSV report endpoints (`/reports/*`).
- Frontend `AdminDashboard`, `ManagerDashboard`, `EmployeeDashboard`, reusable Recharts components, and `ReportsPage`.

### Phase 6 — Seeding, End-to-End Verification & Hardening
- Create `seedData.js` with realistic multi-role, multi-department data across recent months.
- Verify all RBAC boundaries (cross-employee access attempts, Manager salary isolation, Employee approval denial), form validations, and responsive UI states.

