import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '../components/common/ProtectedRoute';
import { RoleGuard } from '../components/common/RoleGuard';
import { AppLayout } from '../components/layout/AppLayout';
import { ROLES } from '../utils/constants';

import { LoginPage } from '../pages/auth/LoginPage';
import { RegisterPage } from '../pages/auth/RegisterPage';
import { ForgotPasswordPage } from '../pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '../pages/auth/ResetPasswordPage';
import { UnauthorizedPage } from '../pages/auth/UnauthorizedPage';

import { DashboardPage } from '../pages/dashboard/DashboardPage';
import { EmployeesListPage } from '../pages/employees/EmployeesListPage';
import { AddEmployeePage } from '../pages/employees/AddEmployeePage';
import { EmployeeProfilePage } from '../pages/employees/EmployeeProfilePage';
import { DepartmentsPage } from '../pages/departments/DepartmentsPage';
import { DepartmentDetailPage } from '../pages/departments/DepartmentDetailPage';
import { AttendanceDashboardPage } from '../pages/attendance/AttendanceDashboardPage';
import { AttendanceHistoryPage } from '../pages/attendance/AttendanceHistoryPage';
import { LeaveRequestsPage } from '../pages/leaves/LeaveRequestsPage';
import { ApplyLeavePage } from '../pages/leaves/ApplyLeavePage';
import { LeaveApprovalPage } from '../pages/leaves/LeaveApprovalPage';
import { LeaveCalendarPage } from '../pages/leaves/LeaveCalendarPage';
import { LeaveDetailPage } from '../pages/leaves/LeaveDetailPage';
import { PayrollDashboardPage } from '../pages/payroll/PayrollDashboardPage';
import { SalarySlipsPage } from '../pages/payroll/SalarySlipsPage';
import { SalaryStructurePage } from '../pages/payroll/SalaryStructurePage';
import { ReportsPage } from '../pages/reports/ReportsPage';
import { UserSettingsPage } from '../pages/settings/UserSettingsPage';
import { ProfileSettingsPage } from '../pages/settings/ProfileSettingsPage';
import { NotificationsPage } from '../pages/notifications/NotificationsPage';

export function AppRoutes() {
  return (
    <Routes>
      {/* Public / Auth Routes */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      {/* Authenticated App Shell */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/unauthorized" element={<UnauthorizedPage />} />

          {/* Admin & Manager Routes */}
          <Route element={<RoleGuard allowedRoles={[ROLES.ADMIN, ROLES.MANAGER]} />}>
            <Route path="/employees" element={<EmployeesListPage />} />
            <Route path="/employees/:id" element={<EmployeeProfilePage />} />
            <Route path="/leaves/approvals" element={<LeaveApprovalPage />} />
            <Route path="/reports" element={<ReportsPage />} />
          </Route>

          {/* Admin-Only Routes */}
          <Route element={<RoleGuard allowedRoles={[ROLES.ADMIN]} />}>
            <Route path="/employees/new" element={<AddEmployeePage />} />
            <Route path="/payroll" element={<PayrollDashboardPage />} />
            <Route path="/payroll/structures" element={<SalaryStructurePage />} />
          </Route>

          {/* All Authenticated Roles */}
          <Route path="/departments" element={<DepartmentsPage />} />
          <Route path="/departments/:id" element={<DepartmentDetailPage />} />
          <Route path="/attendance" element={<AttendanceDashboardPage />} />
          <Route path="/attendance/history" element={<AttendanceHistoryPage />} />
          <Route path="/leaves" element={<LeaveRequestsPage />} />
          <Route path="/leaves/apply" element={<ApplyLeavePage />} />
          <Route path="/leaves/calendar" element={<LeaveCalendarPage />} />
          <Route path="/leaves/:id" element={<LeaveDetailPage />} />
          <Route path="/payroll/slips" element={<SalarySlipsPage />} />
          <Route path="/settings" element={<UserSettingsPage />} />
          <Route path="/settings/profile" element={<ProfileSettingsPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
        </Route>
      </Route>

      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
