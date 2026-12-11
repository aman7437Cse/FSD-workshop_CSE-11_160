import { ROLES } from '../config/constants.js';
import { Attendance } from '../models/Attendance.js';
import { Department } from '../models/Department.js';
import { Employee } from '../models/Employee.js';
import { Leave } from '../models/Leave.js';
import { Notification } from '../models/Notification.js';
import { Payroll } from '../models/Payroll.js';
import {
  getMonthBoundaries,
  normalizeAttendanceDate,
  toTimezoneDateKey,
} from '../utils/attendanceDateUtils.js';

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

async function buildAttendanceTrend(employeeIdsFilter, days = 7) {
  const todayDate = normalizeAttendanceDate(new Date());
  const startDate = new Date(todayDate.getTime() - (days - 1) * 86400000);

  const match = { date: { $gte: startDate, $lte: todayDate } };
  if (employeeIdsFilter) {
    match.employeeId = { $in: employeeIdsFilter };
  }

  const agg = await Attendance.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$date',
        present: { $sum: { $cond: [{ $eq: ['$status', 'PRESENT'] }, 1, 0] } },
        late: { $sum: { $cond: [{ $eq: ['$status', 'LATE'] }, 1, 0] } },
        halfDay: { $sum: { $cond: [{ $eq: ['$status', 'HALF_DAY'] }, 1, 0] } },
        absent: {
          $sum: {
            $cond: [{ $in: ['$status', ['ABSENT', 'ON_LEAVE']] }, 1, 0],
          },
        },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  const byDate = {};
  agg.forEach((row) => {
    byDate[new Date(row._id).toISOString().slice(0, 10)] = row;
  });

  const series = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(todayDate.getTime() - i * 86400000);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
    const row = byDate[key] || { present: 0, late: 0, halfDay: 0, absent: 0 };
    series.push({
      date: key,
      day: `${label} ${key.slice(8, 10)}`,
      present: row.present,
      late: row.late,
      halfDay: row.halfDay,
      absent: row.absent,
    });
  }
  return series;
}

async function buildLeaveStatsChart(employeeIdsFilter) {
  const match = employeeIdsFilter ? { employeeId: { $in: employeeIdsFilter } } : {};
  const agg = await Leave.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$leaveType',
        approved: { $sum: { $cond: [{ $eq: ['$status', 'APPROVED'] }, 1, 0] } },
        pending: { $sum: { $cond: [{ $eq: ['$status', 'PENDING'] }, 1, 0] } },
        rejected: { $sum: { $cond: [{ $eq: ['$status', 'REJECTED'] }, 1, 0] } },
        totalDays: { $sum: '$totalDays' },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  return agg.map((r) => ({
    leaveType: r._id,
    approved: r.approved,
    pending: r.pending,
    rejected: r.rejected,
    totalDays: r.totalDays,
  }));
}

async function getAdminDashboard() {
  const nowKey = toTimezoneDateKey(new Date());
  const [curYear, curMonth] = nowKey.split('-').map(Number);
  const todayDate = normalizeAttendanceDate(nowKey);

  const [
    totalEmployees,
    activeEmployeesList,
    departments,
    todayRecords,
    pendingLeaveRequests,
    pendingApprovals,
    payrollByMonthAgg,
    employeeGrowthAgg,
    attendanceTrends,
    leaveStatistics,
    recentlyAddedEmployees,
    recentLeaves,
    recentAtt,
  ] = await Promise.all([
    Employee.countDocuments(),
    Employee.find({ status: { $in: ['ACTIVE', 'ON_LEAVE'] } })
      .select('firstName lastName employeeCode departmentId dateOfBirth joiningDate designation')
      .lean(),
    Department.find().select('name code').lean(),
    Attendance.find({ date: todayDate }).lean(),
    Leave.countDocuments({ status: 'PENDING' }),
    Leave.find({ status: 'PENDING' })
      .populate({
        path: 'employeeId',
        select: 'firstName lastName employeeCode departmentId profileImage leaveBalances',
        populate: { path: 'departmentId', select: 'name code' },
      })
      .sort({ createdAt: -1 })
      .limit(5),
    Payroll.aggregate([
      {
        $group: {
          _id: { year: '$year', month: '$month' },
          gross: { $sum: '$grossPay' },
          net: { $sum: '$netPay' },
          deductions: { $sum: '$totalDeductions' },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]),
    Employee.aggregate([
      {
        $group: {
          _id: {
            year: { $year: '$joiningDate' },
            month: { $month: '$joiningDate' },
          },
          hires: { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]),
    buildAttendanceTrend(null, 7),
    buildLeaveStatsChart(null),
    Employee.find()
      .populate('departmentId', 'name code')
      .sort({ joiningDate: -1 })
      .limit(5)
      .lean(),
    Leave.find()
      .populate('employeeId', 'firstName lastName')
      .sort({ updatedAt: -1 })
      .limit(4)
      .lean(),
    Attendance.find({ date: todayDate, checkIn: { $ne: null } })
      .populate('employeeId', 'firstName lastName')
      .sort({ checkIn: -1 })
      .limit(4)
      .lean(),
  ]);

  const activeCount = activeEmployeesList.length;
  const presentToday = todayRecords.filter((r) =>
    ['PRESENT', 'LATE', 'HALF_DAY'].includes(r.status)
  ).length;
  const checkedOrLeaveSet = new Set(todayRecords.map((r) => r.employeeId.toString()));
  const explicitAbsentOrLeave = todayRecords.filter((r) =>
    ['ABSENT', 'ON_LEAVE'].includes(r.status)
  ).length;
  const unmarkedAbsent = activeEmployeesList.filter(
    (e) => !checkedOrLeaveSet.has(e._id.toString())
  ).length;
  const absentToday = explicitAbsentOrLeave + unmarkedAbsent;

  // Department-wise employee distribution
  const deptCounts = {};
  activeEmployeesList.forEach((e) => {
    if (e.departmentId) {
      const k = e.departmentId.toString();
      deptCounts[k] = (deptCounts[k] || 0) + 1;
    }
  });
  const departmentDistribution = departments.map((d) => ({
    name: d.name,
    code: d.code,
    value: deptCounts[d._id.toString()] || 0,
  }));

  // Monthly payroll expenses series + latest month KPI
  const monthlyPayrollExpenses = payrollByMonthAgg.map((p) => ({
    period: `${SHORT_MONTHS[p._id.month - 1]} ${p._id.year}`,
    month: SHORT_MONTHS[p._id.month - 1],
    year: p._id.year,
    monthNum: p._id.month,
    gross: p.gross,
    net: p.net,
    deductions: p.deductions,
    count: p.count,
  }));

  const currentMonthPayroll =
    monthlyPayrollExpenses.find((p) => p.monthNum === curMonth && p.year === curYear) ||
    monthlyPayrollExpenses[monthlyPayrollExpenses.length - 1] || {
      period: `${SHORT_MONTHS[curMonth - 1]} ${curYear}`,
      gross: 0,
      net: 0,
      deductions: 0,
      count: 0,
    };

  // Cumulative employee joining trends
  let runningHeadcount = 0;
  const employeeGrowth = employeeGrowthAgg.slice(-8).map((g) => {
    runningHeadcount += g.hires;
    return {
      month: `${SHORT_MONTHS[g._id.month - 1]} ${String(g._id.year).slice(-2)}`,
      hires: g.hires,
      headcount: runningHeadcount,
    };
  });

  // Upcoming birthdays in current or next month
  const nextMonth = curMonth === 12 ? 1 : curMonth + 1;
  const upcomingBirthdays = activeEmployeesList
    .filter((e) => {
      if (!e.dateOfBirth) return false;
      const m = new Date(e.dateOfBirth).getUTCMonth() + 1;
      return m === curMonth || m === nextMonth;
    })
    .slice(0, 5);

  const recentActivities = [
    ...recentLeaves.map((l) => ({
      _id: `act-lv-${l._id}`,
      actor: l.employeeId ? `${l.employeeId.firstName} ${l.employeeId.lastName}` : 'Employee',
      action: `${l.status === 'PENDING' ? 'applied for' : `had ${l.status.toLowerCase()}`} ${l.leaveType.toLowerCase()} leave (${l.totalDays}d)`,
      timestamp: l.updatedAt,
    })),
    ...recentAtt.map((a) => ({
      _id: `act-att-${a._id}`,
      actor: a.employeeId ? `${a.employeeId.firstName} ${a.employeeId.lastName}` : 'Employee',
      action: `checked in (${a.status.toLowerCase()})`,
      timestamp: a.checkIn,
    })),
  ]
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, 6);

  return {
    role: ROLES.ADMIN,
    kpis: {
      totalEmployees,
      activeEmployees: activeCount,
      departmentCount: departments.length,
      presentToday,
      absentToday,
      pendingLeaveRequests,
      monthlyPayrollSummary: currentMonthPayroll,
    },
    charts: {
      attendanceTrends,
      departmentDistribution,
      monthlyPayrollExpenses,
      employeeGrowth,
      leaveStatistics,
    },
    pendingApprovals,
    recentlyAddedEmployees,
    upcomingBirthdays,
    recentActivities,
  };
}

async function getManagerDashboard(requesterEmployee) {
  const nowKey = toTimezoneDateKey(new Date());
  const [curYear, curMonth] = nowKey.split('-').map(Number);
  const todayDate = normalizeAttendanceDate(nowKey);
  const { startDate: monthStart, endDate: monthEnd } = getMonthBoundaries(curMonth, curYear);

  const teamMembers = requesterEmployee
    ? await Employee.find({
        managerId: requesterEmployee._id,
        status: { $in: ['ACTIVE', 'ON_LEAVE'] },
      })
        .populate('departmentId', 'name code')
        .select('firstName lastName employeeCode designation departmentId profileImage status leaveBalances')
        .lean()
    : [];

  const teamIds = teamMembers.map((m) => m._id);

  const [
    todayTeamAttendance,
    myTodayAttendance,
    pendingApprovals,
    teamLeaveCalendar,
    teamAttendanceTrends,
    teamLeaveStatistics,
    recentTeamLeaves,
  ] = await Promise.all([
    Attendance.find({ employeeId: { $in: teamIds }, date: todayDate }).lean(),
    requesterEmployee
      ? Attendance.findOne({ employeeId: requesterEmployee._id, date: todayDate }).lean()
      : null,
    Leave.find({ employeeId: { $in: teamIds }, status: 'PENDING' })
      .populate('employeeId', 'firstName lastName employeeCode designation leaveBalances profileImage')
      .sort({ createdAt: -1 })
      .limit(6),
    Leave.find({
      employeeId: { $in: teamIds },
      status: { $in: ['APPROVED', 'PENDING'] },
      startDate: { $lte: monthEnd },
      endDate: { $gte: monthStart },
    })
      .populate('employeeId', 'firstName lastName employeeCode')
      .sort({ startDate: 1 }),
    buildAttendanceTrend(teamIds, 7),
    buildLeaveStatsChart(teamIds),
    Leave.find({ employeeId: { $in: teamIds } })
      .populate('employeeId', 'firstName lastName')
      .sort({ updatedAt: -1 })
      .limit(6)
      .lean(),
  ]);

  const attMap = {};
  todayTeamAttendance.forEach((a) => {
    attMap[a.employeeId.toString()] = a;
  });

  const teamRosterToday = teamMembers.map((m) => ({
    employee: m,
    attendance: attMap[m._id.toString()] || null,
  }));

  const teamPresentToday = todayTeamAttendance.filter((a) =>
    ['PRESENT', 'LATE', 'HALF_DAY'].includes(a.status)
  ).length;

  const recentTeamActivities = recentTeamLeaves.map((l) => ({
    _id: `mact-${l._id}`,
    actor: l.employeeId ? `${l.employeeId.firstName} ${l.employeeId.lastName}` : 'Teammate',
    action: `${l.leaveType.toLowerCase()} leave (${l.totalDays}d) is ${l.status.toLowerCase()}`,
    timestamp: l.updatedAt,
  }));

  return {
    role: ROLES.MANAGER,
    kpis: {
      totalTeamMembers: teamMembers.length,
      teamPresentToday,
      teamAbsentOrUnmarked: Math.max(0, teamMembers.length - teamPresentToday),
      pendingLeaveApprovals: pendingApprovals.length,
    },
    myTodayAttendance,
    charts: {
      teamAttendanceTrends,
      teamLeaveStatistics,
    },
    teamRosterToday,
    pendingApprovals,
    teamLeaveCalendar,
    recentTeamActivities,
  };
}

async function getEmployeeDashboard(requesterUser, requesterEmployee) {
  const nowKey = toTimezoneDateKey(new Date());
  const [curYear, curMonth] = nowKey.split('-').map(Number);
  const todayDate = normalizeAttendanceDate(nowKey);
  const { startDate, endDate } = getMonthBoundaries(curMonth, curYear);

  if (!requesterEmployee) {
    return {
      role: ROLES.EMPLOYEE,
      todayAttendance: null,
      monthlyAttendanceSummary: { presentDays: 0, lateDays: 0, halfDays: 0, totalWorkHours: 0 },
      leaveBalance: { casual: 0, sick: 0, earned: 0 },
      recentLeaveApplications: [],
      latestPayroll: null,
      personalNotifications: [],
      unreadNotificationsCount: 0,
      personalHoursChart: [],
    };
  }

  const [
    freshEmp,
    todayAttendance,
    monthAttendance,
    recentLeaveApplications,
    latestPayroll,
    personalNotifications,
    unreadNotificationsCount,
  ] = await Promise.all([
    Employee.findById(requesterEmployee._id).select('leaveBalances').lean(),
    Attendance.findOne({ employeeId: requesterEmployee._id, date: todayDate }).lean(),
    Attendance.find({
      employeeId: requesterEmployee._id,
      date: { $gte: startDate, $lte: endDate },
    })
      .sort({ date: 1 })
      .lean(),
    Leave.find({ employeeId: requesterEmployee._id })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
    Payroll.findOne({
      employeeId: requesterEmployee._id,
      status: { $in: ['PROCESSED', 'PAID'] },
    })
      .sort({ year: -1, month: -1 })
      .lean(),
    Notification.find({ recipientId: requesterUser._id })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
    Notification.countDocuments({ recipientId: requesterUser._id, isRead: false }),
  ]);

  const monthlyAttendanceSummary = monthAttendance.reduce(
    (acc, r) => {
      if (r.status === 'PRESENT') acc.presentDays += 1;
      else if (r.status === 'LATE') acc.lateDays += 1;
      else if (r.status === 'HALF_DAY') acc.halfDays += 1;
      else if (r.status === 'ON_LEAVE') acc.onLeaveDays += 1;
      acc.totalWorkHours = Number((acc.totalWorkHours + (r.workHours || 0)).toFixed(2));
      return acc;
    },
    { presentDays: 0, lateDays: 0, halfDays: 0, onLeaveDays: 0, totalWorkHours: 0 }
  );

  const personalHoursChart = monthAttendance.map((r) => ({
    day: new Date(r.date).toISOString().slice(8, 10),
    hours: r.workHours || 0,
  }));

  return {
    role: ROLES.EMPLOYEE,
    todayAttendance,
    monthlyAttendanceSummary,
    leaveBalance: freshEmp?.leaveBalances || requesterEmployee.leaveBalances,
    recentLeaveApplications,
    latestPayroll,
    personalNotifications,
    unreadNotificationsCount,
    personalHoursChart,
  };
}

export async function getDashboardSummary(requesterUser, requesterEmployee) {
  if (requesterUser.role === ROLES.ADMIN) {
    return getAdminDashboard();
  }
  if (requesterUser.role === ROLES.MANAGER) {
    return getManagerDashboard(requesterEmployee);
  }
  return getEmployeeDashboard(requesterUser, requesterEmployee);
}

