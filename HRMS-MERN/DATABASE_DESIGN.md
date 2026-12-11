# HRMS Database Design & Schema Specification

> **Database:** MongoDB (Mongoose ODM)  
> **Collections (7):** `users`, `employees`, `departments`, `attendance`, `leaves`, `payroll`, `notifications`

---

## 1. Design Principles & Normalization Strategy

1. **Identity vs. HR Profile Separation (`users` vs. `employees`):**
   - `users` stores authentication credentials, role, and account status (`email`, `passwordHash`, `role`, `isActive`).
   - `employees` stores HR domain attributes (`employeeCode`, `firstName`, `lastName`, `departmentId`, `managerId`, `salaryStructure`, `leaveBalances`).
   - Linked 1:1 via `employees.userId -> users._id` (unique index). Login `email` and `role` are **never duplicated** inside `employees`; API responses populate `userId` (`email`, `role`, `isActive`).
2. **No Stale Aggregates in `departments`:**
   - `departments` stores only `name`, `code`, `description`, `headId`, and `isActive`. Total employee count is computed dynamically via MongoDB aggregation (`$lookup` / `$count`) so counts can never drift out of sync.
3. **Immutable Historical Snapshots in `payroll`:**
   - While `employees.salaryStructure` defines the *current* compensation template, `payroll` records store the computed monthly `earnings`, `deductions`, `workingDays`, `presentDays`, and `netPay` for that `(employeeId, month, year)` period. This is intentional historical snapshotting (not redundancy): future salary raises must never retroactively alter past paid payslips.
4. **Soft Deactivation Over Hard Deletion:**
   - Employees with historical attendance, leave, or payroll records are terminated/resigned (`Employee.status = 'TERMINATED'` and `User.isActive = false`) instead of hard-deleted, preserving referential integrity and audit history.
5. **Sensitive Field Isolation:**
   - `User.passwordHash`, `Employee.salaryStructure`, and `Employee.bankDetails` use `select: false` at the schema level (or explicit serializer projection) so sensitive credentials and compensation data are never leaked in general list or manager queries.

---

## 2. Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--|| EMPLOYEES : "1:1 userId"
    DEPARTMENTS ||--o{ EMPLOYEES : "1:N departmentId"
    EMPLOYEES ||--o{ EMPLOYEES : "1:N managerId (reports to)"
    EMPLOYEES ||--o| DEPARTMENTS : "headId (manages dept)"
    EMPLOYEES ||--o{ ATTENDANCE : "1:N employeeId"
    USERS ||--o{ ATTENDANCE : "markedBy"
    EMPLOYEES ||--o{ LEAVES : "1:N employeeId"
    EMPLOYEES ||--o{ LEAVES : "reviewedBy"
    EMPLOYEES ||--o{ PAYROLL : "1:N employeeId"
    USERS ||--o{ PAYROLL : "generatedBy"
    USERS ||--o{ NOTIFICATIONS : "1:N recipientId"

    USERS {
        ObjectId _id PK
        String email UK
        String passwordHash
        Enum role
        Boolean isActive
        Date lastLoginAt
        Date passwordChangedAt
    }

    EMPLOYEES {
        ObjectId _id PK
        ObjectId userId FK,UK
        String employeeCode UK
        String firstName
        String lastName
        ObjectId departmentId FK
        ObjectId managerId FK
        String designation
        Enum employmentType
        Date joiningDate
        Enum status
        Object leaveBalances
        Object salaryStructure
        Object bankDetails
    }

    DEPARTMENTS {
        ObjectId _id PK
        String name UK
        String code UK
        String description
        ObjectId headId FK
        Boolean isActive
    }

    ATTENDANCE {
        ObjectId _id PK
        ObjectId employeeId FK
        Date date
        Date checkIn
        Date checkOut
        Number workHours
        Enum status
        String notes
        ObjectId markedBy FK
    }

    LEAVES {
        ObjectId _id PK
        ObjectId employeeId FK
        Enum leaveType
        Date startDate
        Date endDate
        Number totalDays
        String reason
        Enum status
        ObjectId reviewedBy FK
        Date reviewedAt
        String reviewComment
    }

    PAYROLL {
        ObjectId _id PK
        ObjectId employeeId FK
        Number month
        Number year
        Number workingDays
        Number presentDays
        Number paidLeaveDays
        Number unpaidLeaveDays
        Object earnings
        Object deductions
        Number grossPay
        Number totalDeductions
        Number netPay
        Enum status
        Date paidAt
        String paymentReference
        ObjectId generatedBy FK
    }

    NOTIFICATIONS {
        ObjectId _id PK
        ObjectId recipientId FK
        Enum type
        String title
        String message
        Object relatedEntity
        Boolean isRead
        Date readAt
    }
```

---

## 3. Collection Schemas

### 3.1 `users` (`User` Model)
Stores authentication credentials and RBAC role.

| Field | Type | Constraints & Validations | Description |
|---|---|---|---|
| `_id` | `ObjectId` | Primary Key | Auto-generated |
| `email` | `String` | `required`, `unique`, `lowercase`, `trim`, regex email validation | Login email |
| `passwordHash` | `String` | `required`, `select: false`, `minlength: 60` (bcrypt hash) | Bcrypt hash (cost 12) |
| `role` | `String` | `required`, `enum: ['ADMIN', 'MANAGER', 'EMPLOYEE']`, `default: 'EMPLOYEE'` | RBAC role |
| `isActive` | `Boolean` | `default: true` | Blocks login if `false` |
| `lastLoginAt` | `Date` | `default: null` | Audit timestamp of last login |
| `passwordChangedAt` | `Date` | `default: null` | Invalidates older JWTs when set |
| `createdAt` / `updatedAt` | `Date` | `timestamps: true` | Auto-managed |

**Indexes:**
- `{ email: 1 }` (`unique: true`)
- `{ role: 1, isActive: 1 }`

---

### 3.2 `employees` (`Employee` Model)
Stores HR profile, reporting hierarchy, leave balances, and compensation template.

| Field | Type | Constraints & Validations | Description |
|---|---|---|---|
| `_id` | `ObjectId` | Primary Key | Auto-generated |
| `userId` | `ObjectId` | `ref: 'User'`, `required`, `unique` | 1:1 link to `users` |
| `employeeCode` | `String` | `required`, `unique`, `uppercase`, `trim`, `match: /^EMP-\d{4,}$/` | Human-readable ID (e.g., `EMP-0001`) |
| `firstName` | `String` | `required`, `trim`, `minlength: 2`, `maxlength: 50` | Given name |
| `lastName` | `String` | `required`, `trim`, `minlength: 2`, `maxlength: 50` | Family name |
| `phone` | `String` | `required`, `trim`, `match: /^[+]?[\d\s-]{7,20}$/` | Contact phone |
| `dateOfBirth` | `Date` | `default: null` | Optional DOB |
| `gender` | `String` | `enum: ['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY']`, `default: 'PREFER_NOT_TO_SAY'` | Gender |
| `address.street` | `String` | `trim`, `maxlength: 120` | Street line |
| `address.city` | `String` | `trim`, `maxlength: 60` | City |
| `address.state` | `String` | `trim`, `maxlength: 60` | State / Province |
| `address.postalCode` | `String` | `trim`, `maxlength: 20` | ZIP / Postal code |
| `address.country` | `String` | `trim`, `maxlength: 60`, `default: 'India'` | Country |
| `emergencyContact.name` | `String` | `trim`, `maxlength: 80` | Emergency contact name |
| `emergencyContact.relationship` | `String` | `trim`, `maxlength: 40` | Relationship |
| `emergencyContact.phone` | `String` | `trim`, `maxlength: 20` | Emergency phone |
| `departmentId` | `ObjectId` | `ref: 'Department'`, `required` | Assigned department |
| `managerId` | `ObjectId` | `ref: 'Employee'`, `default: null` | Direct reporting manager (cannot equal `_id`) |
| `designation` | `String` | `required`, `trim`, `maxlength: 80` | Job title |
| `employmentType` | `String` | `required`, `enum: ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN']`, `default: 'FULL_TIME'` | Employment classification |
| `joiningDate` | `Date` | `required` | Date of joining |
| `status` | `String` | `required`, `enum: ['ACTIVE', 'ON_LEAVE', 'RESIGNED', 'TERMINATED']`, `default: 'ACTIVE'` | Current HR status |
| `leaveBalances.annual` | `Number` | `min: 0`, `default: 15` | Remaining annual leave days |
| `leaveBalances.sick` | `Number` | `min: 0`, `default: 10` | Remaining sick leave days |
| `leaveBalances.casual` | `Number` | `min: 0`, `default: 7` | Remaining casual leave days |
| `salaryStructure` | `Subdocument` | `select: false` (explicitly selected only for Admin or self) | Compensation components |
| `salaryStructure.basic` | `Number` | `required`, `min: 0` | Monthly basic pay |
| `salaryStructure.hra` | `Number` | `min: 0`, `default: 0` | House Rent Allowance |
| `salaryStructure.allowances` | `Number` | `min: 0`, `default: 0` | Other fixed allowances |
| `salaryStructure.taxDeduction` | `Number` | `min: 0`, `default: 0` | Standard monthly TDS/tax |
| `salaryStructure.pfDeduction` | `Number` | `min: 0`, `default: 0` | Provident Fund / retirement deduction |
| `bankDetails` | `Subdocument` | `select: false` | Payment account metadata |
| `bankDetails.bankName` | `String` | `trim`, `maxlength: 80` | Bank name |
| `bankDetails.accountNumberMasked` | `String` | `trim`, `maxlength: 24` | Masked account (e.g., `XXXXXX1234`) |
| `bankDetails.ifscOrRouting` | `String` | `trim`, `uppercase`, `maxlength: 20` | Bank routing/IFSC code |
| `createdAt` / `updatedAt` | `Date` | `timestamps: true` | Auto-managed |

**Virtuals:**
- `fullName`: `${firstName} ${lastName}`

**Schema Hook / Validation:**
- Pre-save validation ensures `managerId` is never equal to `this._id` (prevents self-reporting cycles).

**Indexes:**
- `{ userId: 1 }` (`unique: true`)
- `{ employeeCode: 1 }` (`unique: true`)
- `{ departmentId: 1, status: 1 }`
- `{ managerId: 1, status: 1 }`
- `{ firstName: 'text', lastName: 'text', employeeCode: 'text', designation: 'text' }` (search support)

---

### 3.3 `departments` (`Department` Model)
Stores organizational units and optional department head reference.

| Field | Type | Constraints & Validations | Description |
|---|---|---|---|
| `_id` | `ObjectId` | Primary Key | Auto-generated |
| `name` | `String` | `required`, `unique`, `trim`, `minlength: 2`, `maxlength: 80` | Department name |
| `code` | `String` | `required`, `unique`, `uppercase`, `trim`, `match: /^[A-Z0-9-]{2,15}$/` | Short code (e.g., `ENG`, `HR`) |
| `description` | `String` | `trim`, `maxlength: 500`, `default: ''` | Department mission/notes |
| `headId` | `ObjectId` | `ref: 'Employee'`, `default: null` | Department head |
| `isActive` | `Boolean` | `default: true` | Soft-active toggle |
| `createdAt` / `updatedAt` | `Date` | `timestamps: true` | Auto-managed |

**Indexes:**
- `{ name: 1 }` (`unique: true`)
- `{ code: 1 }` (`unique: true`)
- `{ isActive: 1 }`

---

### 3.4 `attendance` (`Attendance` Model)
Stores one normalized record per employee per UTC calendar day.

| Field | Type | Constraints & Validations | Description |
|---|---|---|---|
| `_id` | `ObjectId` | Primary Key | Auto-generated |
| `employeeId` | `ObjectId` | `ref: 'Employee'`, `required` | Employee reference |
| `date` | `Date` | `required` | Normalized to UTC `00:00:00.000Z` |
| `checkIn` | `Date` | `default: null` | Timestamp of check-in |
| `checkOut` | `Date` | `default: null` | Timestamp of check-out (`>= checkIn`) |
| `workHours` | `Number` | `min: 0`, `max: 24`, `default: 0` | Computed `(checkOut - checkIn) / 3600000` rounded to 2 decimals |
| `status` | `String` | `required`, `enum: ['PRESENT', 'ABSENT', 'HALF_DAY', 'LATE', 'ON_LEAVE']`, `default: 'PRESENT'` | Daily attendance classification |
| `notes` | `String` | `trim`, `maxlength: 300`, `default: ''` | Admin override reason or employee note |
| `markedBy` | `ObjectId` | `ref: 'User'`, `default: null` | Populated when manually created/edited by Admin |
| `createdAt` / `updatedAt` | `Date` | `timestamps: true` | Auto-managed |

**Indexes:**
- `{ employeeId: 1, date: 1 }` (`unique: true`) — guarantees at most one attendance entry per employee per day.
- `{ date: -1, status: 1 }` — fast daily organization summaries & dashboard stats.

---

### 3.5 `leaves` (`Leave` Model)
Stores leave requests, date intervals, and manager/HR review decisions.

| Field | Type | Constraints & Validations | Description |
|---|---|---|---|
| `_id` | `ObjectId` | Primary Key | Auto-generated |
| `employeeId` | `ObjectId` | `ref: 'Employee'`, `required` | Applicant employee |
| `leaveType` | `String` | `required`, `enum: ['ANNUAL', 'SICK', 'CASUAL', 'UNPAID']` | Leave category |
| `startDate` | `Date` | `required` | Normalized UTC start day |
| `endDate` | `Date` | `required` (`>= startDate`) | Normalized UTC end day |
| `totalDays` | `Number` | `required`, `min: 0.5`, `max: 365` | Calculated business/leave days |
| `reason` | `String` | `required`, `trim`, `minlength: 5`, `maxlength: 500` | Employee justification |
| `status` | `String` | `required`, `enum: ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']`, `default: 'PENDING'` | Workflow state |
| `reviewedBy` | `ObjectId` | `ref: 'Employee'`, `default: null` | Approver/rejector employee |
| `reviewedAt` | `Date` | `default: null` | Decision timestamp |
| `reviewComment` | `String` | `trim`, `maxlength: 400`, `default: ''` | Reviewer note |
| `createdAt` / `updatedAt` | `Date` | `timestamps: true` | Auto-managed |

**Business & Integrity Rules (Service Layer):**
- Overlapping `PENDING` or `APPROVED` leave requests for the same `employeeId` are rejected with `409 Conflict`.
- On `APPROVED` for `ANNUAL`/`SICK`/`CASUAL`, `Employee.leaveBalances[type]` is atomically decremented using conditional `$gte: totalDays` to prevent negative balances under concurrent approvals.

**Indexes:**
- `{ employeeId: 1, status: 1, startDate: -1 }`
- `{ status: 1, createdAt: -1 }`
- `{ startDate: 1, endDate: 1 }`

---

### 3.6 `payroll` (`Payroll` Model)
Stores monthly payroll calculation snapshots and disbursement state.

| Field | Type | Constraints & Validations | Description |
|---|---|---|---|
| `_id` | `ObjectId` | Primary Key | Auto-generated |
| `employeeId` | `ObjectId` | `ref: 'Employee'`, `required` | Target employee |
| `month` | `Number` | `required`, `min: 1`, `max: 12`, integer | Pay month (`1`–`12`) |
| `year` | `Number` | `required`, `min: 2020`, `max: 2100`, integer | Pay year |
| `payPeriodStart` | `Date` | `required` | First UTC day of month |
| `payPeriodEnd` | `Date` | `required` | Last UTC day of month |
| `workingDays` | `Number` | `required`, `min: 1`, `max: 31` | Scheduled working days in month |
| `presentDays` | `Number` | `required`, `min: 0` | Full + `0.5 * halfDays` worked |
| `paidLeaveDays` | `Number` | `required`, `min: 0`, `default: 0` | Approved paid leave days in period |
| `unpaidLeaveDays` | `Number` | `required`, `min: 0`, `default: 0` | Approved `UNPAID` leave days in period |
| `earnings.basic` | `Number` | `required`, `min: 0` | Snapshot basic pay |
| `earnings.hra` | `Number` | `min: 0`, `default: 0` | Snapshot HRA |
| `earnings.allowances` | `Number` | `min: 0`, `default: 0` | Snapshot allowances |
| `earnings.bonus` | `Number` | `min: 0`, `default: 0` | Optional monthly bonus |
| `deductions.tax` | `Number` | `min: 0`, `default: 0` | Income tax / TDS |
| `deductions.pf` | `Number` | `min: 0`, `default: 0` | Provident fund |
| `deductions.unpaidLeaveDeduction` | `Number` | `min: 0`, `default: 0` | `(grossBase / workingDays) * unpaidLeaveDays` |
| `deductions.other` | `Number` | `min: 0`, `default: 0` | Miscellaneous deductions |
| `grossPay` | `Number` | `required`, `min: 0` | Sum of `earnings.*` |
| `totalDeductions` | `Number` | `required`, `min: 0` | Sum of `deductions.*` |
| `netPay` | `Number` | `required`, `min: 0` | `Math.max(0, grossPay - totalDeductions)` |
| `status` | `String` | `required`, `enum: ['DRAFT', 'PROCESSED', 'PAID']`, `default: 'DRAFT'` | Lifecycle status |
| `paidAt` | `Date` | `default: null` | Timestamp when marked paid |
| `paymentReference` | `String` | `trim`, `maxlength: 80`, `default: ''` | Transaction / bank reference |
| `generatedBy` | `ObjectId` | `ref: 'User'`, `required` | Admin who generated payroll |
| `createdAt` / `updatedAt` | `Date` | `timestamps: true` | Auto-managed |

**Indexes:**
- `{ employeeId: 1, month: 1, year: 1 }` (`unique: true`) — prevents duplicate payroll slips for the same employee and month.
- `{ year: -1, month: -1, status: 1 }`

---

### 3.7 `notifications` (`Notification` Model)
Stores role-relevant in-app alerts triggered by Leave, Attendance, and Payroll events.

| Field | Type | Constraints & Validations | Description |
|---|---|---|---|
| `_id` | `ObjectId` | Primary Key | Auto-generated |
| `recipientId` | `ObjectId` | `ref: 'User'`, `required` | Target user account |
| `type` | `String` | `required`, `enum: ['LEAVE_APPLIED', 'LEAVE_APPROVED', 'LEAVE_REJECTED', 'PAYROLL_PROCESSED', 'PAYROLL_PAID', 'ATTENDANCE_ALERT', 'SYSTEM']` | Notification category |
| `title` | `String` | `required`, `trim`, `maxlength: 120` | Short notification heading |
| `message` | `String` | `required`, `trim`, `maxlength: 500` | Human-readable detail |
| `relatedEntity.model` | `String` | `enum: ['Leave', 'Payroll', 'Attendance', 'Employee', null]`, `default: null` | Linked domain model |
| `relatedEntity.id` | `ObjectId` | `default: null` | Linked document ID |
| `isRead` | `Boolean` | `default: false` | Read flag |
| `readAt` | `Date` | `default: null` | Timestamp when read |
| `createdAt` / `updatedAt` | `Date` | `timestamps: true` | Auto-managed |

**Indexes:**
- `{ recipientId: 1, isRead: 1, createdAt: -1 }` — fast unread badge count and sorted notification feed.

