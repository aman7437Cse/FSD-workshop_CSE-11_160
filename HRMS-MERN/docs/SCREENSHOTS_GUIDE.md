# PeopleCore HRMS — Academic Submission & Screenshot Capture Guide

Follow this checklist when preparing your final screenshots, GitHub repository submission, and live URL test.

## 1. Local Demo Verification Command
Run backend (`http://localhost:5001`) and frontend (`http://localhost:5173`):
```bash
# Terminal 1 (Backend + In-Memory MongoDB Seeded)
cd backend && USE_IN_MEMORY_DB=true npm run dev

# Terminal 2 (Frontend)
cd frontend && npm run dev
```

## 2. Recommended Screenshots to Capture in Browser
Log in with password `Password@123` and capture full-window (`1440x900`) and mobile (`375x812`) screenshots for your report appendix:

1. **Login Page (`/login`)** — Show quick-fill role options, validation styling, and clean PeopleCore branding.
2. **Admin Dashboard (`/dashboard` as `aarav.sharma@peoplecore.io`)** — Show top 4 KPI cards + 5 Recharts visualizations + HR Announcement modal.
3. **Employee Directory & Profile (`/employees` & `/employees/:id`)** — Show search, department filter, pagination, and complete employee profile.
4. **Department Management (`/departments`)** — Show department cards with live headcounts and manager assignment.
5. **Attendance Dashboard (`/attendance` as Employee)** — Show live IST clock, Check-In / Check-Out button state, and monthly attendance calendar.
6. **Leave Approval Workflow (`/leaves/approvals` as Manager `ananya.iyer@peoplecore.io`)** — Show pending request with Approve/Reject remark modal.
7. **Payroll & PDF Salary Slip (`/payroll` & `/payroll/slips`)** — Show corporate payslip preview modal + downloaded PDF file.
8. **Reports & Real-Time Notifications (`/reports` & `/notifications`)** — Show CSV report export tab + live notification feed.
9. **Mobile Responsive Drawer (`375x812`)** — Show mobile navigation drawer and zero horizontal overflow on dashboard/tables.

