import { asyncHandler } from '../middleware/asyncHandler.js';
import * as attendanceService from '../services/attendanceService.js';
import { sendSuccess } from '../utils/ApiResponse.js';

export const checkIn = asyncHandler(async (req, res) => {
  const record = await attendanceService.checkIn(req.employee, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: `Checked in successfully (${record.status})`,
    data: record,
  });
});

export const checkOut = asyncHandler(async (req, res) => {
  const record = await attendanceService.checkOut(req.employee, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: `Checked out successfully (${record.workHours} hrs logged)`,
    data: record,
  });
});

export const getMyAttendance = asyncHandler(async (req, res) => {
  const data = await attendanceService.getMyAttendance(req.employee, req.query);
  return sendSuccess(res, {
    message: 'Personal attendance retrieved successfully',
    data,
  });
});

export const listAttendance = asyncHandler(async (req, res) => {
  const result = await attendanceService.listAttendance(req.query, req.user, req.employee);
  return sendSuccess(res, {
    message: 'Attendance records retrieved successfully',
    data: {
      items: result.items,
      summary: result.summary,
      absentEmployees: result.absentEmployees,
    },
    meta: result.meta,
  });
});

export const getAttendanceById = asyncHandler(async (req, res) => {
  const record = await attendanceService.getAttendanceById(
    req.params.id,
    req.user,
    req.employee
  );
  return sendSuccess(res, {
    message: 'Attendance record retrieved successfully',
    data: record,
  });
});

export const recordManualAttendance = asyncHandler(async (req, res) => {
  const record = await attendanceService.recordManualAttendance(req.body, req.user);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Attendance record saved successfully',
    data: record,
  });
});

export const getMonthlyReport = asyncHandler(async (req, res) => {
  const report = await attendanceService.getMonthlyReport(
    req.query,
    req.user,
    req.employee
  );

  if (req.query.format === 'csv') {
    const escape = (v) => {
      const str = String(v ?? '');
      return str.includes(',') || str.includes('"') ? `"${str.replace(/"/g, '""')}"` : str;
    };
    const headers = [
      'Employee ID',
      'Name',
      'Department',
      'Designation',
      'Present',
      'Late',
      'Half Day',
      'On Leave',
      'Absent',
      'Incomplete',
      'Total Hours',
      'Attendance %',
    ];
    const rows = report.employeeRows.map((r) => [
      r.employeeCode,
      r.fullName,
      r.department,
      r.designation,
      r.presentDays,
      r.lateDays,
      r.halfDays,
      r.onLeaveDays,
      r.absentDays,
      r.incompleteDays,
      r.totalWorkHours,
      `${r.attendanceRate}%`,
    ]);
    const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join(
      '\n'
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="attendance-report-${report.year}-${String(report.month).padStart(2, '0')}.csv"`
    );
    return res.status(200).send(csv);
  }

  return sendSuccess(res, {
    message: 'Monthly attendance report generated',
    data: report,
  });
});

