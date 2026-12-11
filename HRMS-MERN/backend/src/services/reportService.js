import { ROLES } from '../config/constants.js';
import { Attendance } from '../models/Attendance.js';
import { Department } from '../models/Department.js';
import { Employee } from '../models/Employee.js';
import { Leave } from '../models/Leave.js';
import { Payroll } from '../models/Payroll.js';
import { ApiError } from '../utils/ApiError.js';
import { getMonthBoundaries, normalizeAttendanceDate } from '../utils/attendanceDateUtils.js';

function getScopedEmployeeFilter(requesterUser, requesterEmployee, query = {}) {
  const filter = {};
  if (requesterUser.role === ROLES.MANAGER) {
    if (!requesterEmployee) {
      throw new ApiError(403, 'Manager profile required', 'FORBIDDEN');
    }
    filter.managerId = requesterEmployee._id;
  } else if (query.departmentId) {
    filter.departmentId = query.departmentId;
  }
  if (query.status) {
    filter.status = query.status;
  }
  return filter;
}

export async function getEmployeeReport(query, requesterUser, requesterEmployee) {
  const filter = getScopedEmployeeFilter(requesterUser, requesterEmployee, query);
  if (query.startDate || query.endDate) {
    filter.joiningDate = {};
    if (query.startDate) filter.joiningDate.$gte = normalizeAttendanceDate(query.startDate);
    if (query.endDate) filter.joiningDate.$lte = normalizeAttendanceDate(query.endDate);
  }

  const employees = await Employee.find(filter)
    .populate('userId', 'email role isActive')
    .populate('departmentId', 'name code')
    .populate('managerId', 'firstName lastName')
    .sort({ employeeCode: 1 })
    .lean();

  const rows = employees.map((e) => ({
    _id: e._id,
    employeeCode: e.employeeCode,
    fullName: `${e.firstName} ${e.lastName}`,
    email: e.userId?.email || '',
    department: e.departmentId?.name || 'Unassigned',
    designation: e.designation,
    employmentType: e.employmentType,
    joiningDate: e.joiningDate ? new Date(e.joiningDate).toISOString().slice(0, 10) : '',
    status: e.status,
    manager: e.managerId ? `${e.managerId.firstName} ${e.managerId.lastName}` : 'Executive',
  }));

  return { rows, total: rows.length };
}

export async function getDepartmentReport() {
  const [departments, empCounts, leaveCounts] = await Promise.all([
    Department.find()
      .populate('headId', 'firstName lastName employeeCode')
      .sort({ name: 1 })
      .lean(),
    Employee.aggregate([
      {
        $group: {
          _id: '$departmentId',
          totalEmployees: { $sum: 1 },
          activeEmployees: {
            $sum: { $cond: [{ $in: ['$status', ['ACTIVE', 'ON_LEAVE']] }, 1, 0] },
          },
        },
      },
    ]),
    Leave.aggregate([
      { $match: { status: 'APPROVED' } },
      {
        $lookup: {
          from: 'employees',
          localField: 'employeeId',
          foreignField: '_id',
          as: 'emp',
        },
      },
      { $unwind: '$emp' },
      {
        $group: {
          _id: '$emp.departmentId',
          approvedLeaveDays: { $sum: '$totalDays' },
        },
      },
    ]),
  ]);

  const empMap = {};
  empCounts.forEach((c) => {
    if (c._id) empMap[c._id.toString()] = c;
  });
  const lvMap = {};
  leaveCounts.forEach((c) => {
    if (c._id) lvMap[c._id.toString()] = c.approvedLeaveDays;
  });

  const rows = departments.map((d) => {
    const idStr = d._id.toString();
    const counts = empMap[idStr] || { totalEmployees: 0, activeEmployees: 0 };
    return {
      _id: d._id,
      code: d.code,
      name: d.name,
      manager: d.headId ? `${d.headId.firstName} ${d.headId.lastName}` : 'Unassigned',
      totalEmployees: counts.totalEmployees,
      activeEmployees: counts.activeEmployees,
      approvedLeaveDays: lvMap[idStr] || 0,
      status: d.isActive ? 'Active' : 'Inactive',
    };
  });

  return { rows, total: rows.length };
}

export async function getAttendanceReport(query, requesterUser, requesterEmployee) {
  const empFilter = getScopedEmployeeFilter(requesterUser, requesterEmployee, {
    departmentId: query.departmentId,
  });
  const employees = await Employee.find(empFilter)
    .populate('departmentId', 'name code')
    .sort({ employeeCode: 1 })
    .lean();

  const attFilter = { employeeId: { $in: employees.map((e) => e._id) } };
  if (query.startDate || query.endDate) {
    attFilter.date = {};
    if (query.startDate) attFilter.date.$gte = normalizeAttendanceDate(query.startDate);
    if (query.endDate) attFilter.date.$lte = normalizeAttendanceDate(query.endDate);
  }

  const logs = await Attendance.find(attFilter).lean();
  const byEmp = {};
  logs.forEach((l) => {
    const id = l.employeeId.toString();
    if (!byEmp[id]) byEmp[id] = [];
    byEmp[id].push(l);
  });

  const rows = employees.map((e) => {
    const empLogs = byEmp[e._id.toString()] || [];
    let present = 0;
    let late = 0;
    let halfDay = 0;
    let onLeave = 0;
    let totalHours = 0;
    empLogs.forEach((l) => {
      if (l.status === 'PRESENT') present += 1;
      else if (l.status === 'LATE') late += 1;
      else if (l.status === 'HALF_DAY') halfDay += 1;
      else if (l.status === 'ON_LEAVE') onLeave += 1;
      totalHours += l.workHours || 0;
    });
    const attended = present + late + halfDay * 0.5;
    const rate = empLogs.length ? Math.round((attended / empLogs.length) * 100) : 0;
    return {
      _id: e._id,
      employeeCode: e.employeeCode,
      fullName: `${e.firstName} ${e.lastName}`,
      department: e.departmentId?.name || 'Unassigned',
      presentDays: present,
      lateDays: late,
      halfDays: halfDay,
      onLeaveDays: onLeave,
      totalWorkHours: Number(totalHours.toFixed(2)),
      attendanceRate: rate,
    };
  });

  return { rows, total: rows.length };
}

export async function getLeaveReport(query, requesterUser, requesterEmployee) {
  const empFilter = getScopedEmployeeFilter(requesterUser, requesterEmployee, {
    departmentId: query.departmentId,
  });
  const employees = await Employee.find(empFilter)
    .populate('departmentId', 'name code')
    .sort({ employeeCode: 1 })
    .lean();

  const lvFilter = { employeeId: { $in: employees.map((e) => e._id) } };
  if (query.leaveType) lvFilter.leaveType = query.leaveType;
  if (query.status) lvFilter.status = query.status;
  if (query.startDate || query.endDate) {
    lvFilter.startDate = {};
    if (query.startDate) lvFilter.startDate.$gte = normalizeAttendanceDate(query.startDate);
    if (query.endDate) lvFilter.startDate.$lte = normalizeAttendanceDate(query.endDate);
  }

  const leaves = await Leave.find(lvFilter).lean();
  const byEmp = {};
  leaves.forEach((l) => {
    const id = l.employeeId.toString();
    if (!byEmp[id]) byEmp[id] = [];
    byEmp[id].push(l);
  });

  const rows = employees.map((e) => {
    const empLeaves = byEmp[e._id.toString()] || [];
    const approvedDays = empLeaves
      .filter((l) => l.status === 'APPROVED')
      .reduce((s, l) => s + l.totalDays, 0);
    const pendingDays = empLeaves
      .filter((l) => l.status === 'PENDING')
      .reduce((s, l) => s + l.totalDays, 0);
    const rejectedCount = empLeaves.filter((l) => l.status === 'REJECTED').length;
    return {
      _id: e._id,
      employeeCode: e.employeeCode,
      fullName: `${e.firstName} ${e.lastName}`,
      department: e.departmentId?.name || 'Unassigned',
      totalRequests: empLeaves.length,
      approvedDays,
      pendingDays,
      rejectedCount,
      remainingCasual: e.leaveBalances?.casual ?? 0,
      remainingSick: e.leaveBalances?.sick ?? 0,
      remainingEarned: e.leaveBalances?.earned ?? 0,
    };
  });

  return { rows, total: rows.length };
}

export async function getPayrollReport(query = {}) {
  const filter = {};
  if (query.month) filter.month = Number(query.month);
  if (query.year) filter.year = Number(query.year);
  if (query.status) filter.status = query.status;
  if (query.departmentId) {
    const empIds = await Employee.find({ departmentId: query.departmentId }).distinct('_id');
    filter.employeeId = { $in: empIds };
  }

  const records = await Payroll.find(filter)
    .populate({
      path: 'employeeId',
      select: 'firstName lastName employeeCode designation departmentId',
      populate: { path: 'departmentId', select: 'name code' },
    })
    .sort({ year: -1, month: -1 })
    .lean();

  const rows = records.map((p) => ({
    _id: p._id,
    employeeCode: p.employeeId?.employeeCode || '',
    fullName: p.employeeId ? `${p.employeeId.firstName} ${p.employeeId.lastName}` : '',
    department: p.employeeId?.departmentId?.name || 'Unassigned',
    period: `${String(p.month).padStart(2, '0')}/${p.year}`,
    basic: p.earnings?.basic || 0,
    allowances: p.totalAllowances || 0,
    grossPay: p.grossPay || 0,
    totalDeductions: p.totalDeductions || 0,
    netPay: p.netPay || 0,
    status: p.status,
  }));

  const totals = rows.reduce(
    (acc, r) => {
      acc.gross += r.grossPay;
      acc.deductions += r.totalDeductions;
      acc.net += r.netPay;
      return acc;
    },
    { gross: 0, deductions: 0, net: 0 }
  );

  return { rows, totals, total: rows.length };
}

