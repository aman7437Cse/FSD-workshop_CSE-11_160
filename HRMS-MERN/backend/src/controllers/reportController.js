import { asyncHandler } from '../middleware/asyncHandler.js';
import * as reportService from '../services/reportService.js';
import { sendSuccess } from '../utils/ApiResponse.js';

function sendCsvResponse(res, filename, headers, rows) {
  const escape = (v) => {
    const str = String(v ?? '');
    return str.includes(',') || str.includes('"') ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.status(200).send(csv);
}

export const employeeReport = asyncHandler(async (req, res) => {
  const data = await reportService.getEmployeeReport(req.query, req.user, req.employee);
  if (req.query.format === 'csv') {
    return sendCsvResponse(
      res,
      'employee-report.csv',
      ['Employee ID', 'Name', 'Email', 'Department', 'Designation', 'Type', 'Joining Date', 'Status', 'Manager'],
      data.rows.map((r) => [
        r.employeeCode,
        r.fullName,
        r.email,
        r.department,
        r.designation,
        r.employmentType,
        r.joiningDate,
        r.status,
        r.manager,
      ])
    );
  }
  return sendSuccess(res, { message: 'Employee report generated', data });
});

export const departmentReport = asyncHandler(async (req, res) => {
  const data = await reportService.getDepartmentReport();
  if (req.query.format === 'csv') {
    return sendCsvResponse(
      res,
      'department-report.csv',
      ['Code', 'Department', 'Manager', 'Total Employees', 'Active Employees', 'Approved Leave Days', 'Status'],
      data.rows.map((r) => [
        r.code,
        r.name,
        r.manager,
        r.totalEmployees,
        r.activeEmployees,
        r.approvedLeaveDays,
        r.status,
      ])
    );
  }
  return sendSuccess(res, { message: 'Department report generated', data });
});

export const attendanceReport = asyncHandler(async (req, res) => {
  const data = await reportService.getAttendanceReport(req.query, req.user, req.employee);
  if (req.query.format === 'csv') {
    return sendCsvResponse(
      res,
      'attendance-report.csv',
      ['Employee ID', 'Name', 'Department', 'Present', 'Late', 'Half Day', 'On Leave', 'Total Hours', 'Attendance %'],
      data.rows.map((r) => [
        r.employeeCode,
        r.fullName,
        r.department,
        r.presentDays,
        r.lateDays,
        r.halfDays,
        r.onLeaveDays,
        r.totalWorkHours,
        `${r.attendanceRate}%`,
      ])
    );
  }
  return sendSuccess(res, { message: 'Attendance report generated', data });
});

export const leaveReport = asyncHandler(async (req, res) => {
  const data = await reportService.getLeaveReport(req.query, req.user, req.employee);
  if (req.query.format === 'csv') {
    return sendCsvResponse(
      res,
      'leave-report.csv',
      ['Employee ID', 'Name', 'Department', 'Requests', 'Approved Days', 'Pending Days', 'Rejected', 'Casual Bal', 'Sick Bal', 'Earned Bal'],
      data.rows.map((r) => [
        r.employeeCode,
        r.fullName,
        r.department,
        r.totalRequests,
        r.approvedDays,
        r.pendingDays,
        r.rejectedCount,
        r.remainingCasual,
        r.remainingSick,
        r.remainingEarned,
      ])
    );
  }
  return sendSuccess(res, { message: 'Leave report generated', data });
});

export const payrollReport = asyncHandler(async (req, res) => {
  const data = await reportService.getPayrollReport(req.query);
  if (req.query.format === 'csv') {
    return sendCsvResponse(
      res,
      'payroll-report.csv',
      ['Employee ID', 'Name', 'Department', 'Period', 'Basic', 'Allowances', 'Gross Pay', 'Deductions', 'Net Pay', 'Status'],
      data.rows.map((r) => [
        r.employeeCode,
        r.fullName,
        r.department,
        r.period,
        r.basic,
        r.allowances,
        r.grossPay,
        r.totalDeductions,
        r.netPay,
        r.status,
      ])
    );
  }
  return sendSuccess(res, { message: 'Payroll report generated', data });
});

