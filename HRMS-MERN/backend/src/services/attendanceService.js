import { ATTENDANCE_RULES, ROLES } from '../config/constants.js';
import { Attendance } from '../models/Attendance.js';
import { Employee } from '../models/Employee.js';
import { ApiError } from '../utils/ApiError.js';
import {
  calculateWorkingHours,
  determineCheckInStatus,
  getMonthBoundaries,
  normalizeAttendanceDate,
  toTimezoneDateKey,
} from '../utils/attendanceDateUtils.js';

function formatRecord(doc, todayDate) {
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  const dateObj = new Date(obj.date);
  const dateKey = dateObj.toISOString().slice(0, 10);
  const isPast = dateObj.getTime() < todayDate.getTime();
  obj.dateKey = dateKey;
  obj.isIncomplete = Boolean(obj.checkIn && !obj.checkOut && isPast);
  return obj;
}

export async function checkIn(employee, { notes = '', timestamp } = {}) {
  if (!employee) {
    throw new ApiError(403, 'Employee profile required for check-in', 'FORBIDDEN');
  }

  const now = timestamp ? new Date(timestamp) : new Date();
  const date = normalizeAttendanceDate(now);
  const existing = await Attendance.findOne({ employeeId: employee._id, date });

  if (existing) {
    if (existing.status === 'ON_LEAVE') {
      throw new ApiError(409, 'Cannot check in on an approved leave day', 'ON_LEAVE_CONFLICT');
    }
    if (existing.checkIn) {
      throw new ApiError(
        409,
        'You have already checked in for today',
        'DUPLICATE_CHECKIN'
      );
    }
  }

  const computedStatus = determineCheckInStatus(now, ATTENDANCE_RULES);

  const record = existing
    ? await Attendance.findByIdAndUpdate(
        existing._id,
        {
          checkIn: now,
          status: computedStatus,
          notes: notes || existing.notes,
        },
        { new: true }
      )
    : await Attendance.create({
        employeeId: employee._id,
        date,
        checkIn: now,
        checkOut: null,
        workHours: 0,
        status: computedStatus,
        notes,
      });

  return formatRecord(record, normalizeAttendanceDate(new Date()));
}

export async function checkOut(employee, { notes, timestamp } = {}) {
  if (!employee) {
    throw new ApiError(403, 'Employee profile required for check-out', 'FORBIDDEN');
  }

  const now = timestamp ? new Date(timestamp) : new Date();
  const date = normalizeAttendanceDate(now);
  const existing = await Attendance.findOne({ employeeId: employee._id, date });

  if (!existing || !existing.checkIn) {
    throw new ApiError(
      400,
      'You must check in before checking out',
      'CHECKIN_REQUIRED'
    );
  }

  if (existing.checkOut) {
    throw new ApiError(
      409,
      'You have already checked out for today',
      'DUPLICATE_CHECKOUT'
    );
  }

  if (now.getTime() < new Date(existing.checkIn).getTime()) {
    throw new ApiError(400, 'Check-out time cannot be earlier than check-in time', 'INVALID_TIME');
  }

  const workHours = calculateWorkingHours(existing.checkIn, now);
  const finalStatus =
    workHours < ATTENDANCE_RULES.HALF_DAY_MAX_HOURS ? 'HALF_DAY' : existing.status;

  existing.checkOut = now;
  existing.workHours = workHours;
  existing.status = finalStatus;
  if (notes !== undefined) {
    existing.notes = notes;
  }

  await existing.save();
  return formatRecord(existing, normalizeAttendanceDate(new Date()));
}

export async function getMyAttendance(employee, query = {}) {
  if (!employee) {
    throw new ApiError(403, 'Employee profile not linked to user', 'FORBIDDEN');
  }

  const nowKey = toTimezoneDateKey(new Date());
  const [defaultYear, defaultMonth] = nowKey.split('-').map(Number);

  const month = Number(query.month) || defaultMonth;
  const year = Number(query.year) || defaultYear;
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 15));

  const todayDate = normalizeAttendanceDate(new Date());
  const { startDate, endDate } = getMonthBoundaries(month, year);

  const monthFilter = {
    employeeId: employee._id,
    date: { $gte: startDate, $lte: endDate },
  };

  const listFilter = { ...monthFilter };
  if (query.status) {
    listFilter.status = query.status;
  }

  const [todayRecord, monthRecords, pagedRecords, total] = await Promise.all([
    Attendance.findOne({ employeeId: employee._id, date: todayDate }),
    Attendance.find(monthFilter).sort({ date: 1 }),
    Attendance.find(listFilter)
      .sort({ date: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Attendance.countDocuments(listFilter),
  ]);

  const enrichedMonth = monthRecords.map((r) => formatRecord(r, todayDate));
  const summary = enrichedMonth.reduce(
    (acc, r) => {
      if (r.status === 'PRESENT') acc.presentDays += 1;
      else if (r.status === 'LATE') acc.lateDays += 1;
      else if (r.status === 'HALF_DAY') acc.halfDays += 1;
      else if (r.status === 'ABSENT') acc.absentDays += 1;
      else if (r.status === 'ON_LEAVE') acc.onLeaveDays += 1;
      if (r.isIncomplete) acc.incompleteDays += 1;
      acc.totalWorkHours = Number((acc.totalWorkHours + (r.workHours || 0)).toFixed(2));
      return acc;
    },
    {
      month,
      year,
      totalDays: enrichedMonth.length,
      presentDays: 0,
      lateDays: 0,
      halfDays: 0,
      absentDays: 0,
      onLeaveDays: 0,
      incompleteDays: 0,
      totalWorkHours: 0,
      averageWorkHours: 0,
    }
  );

  const workedEntries = enrichedMonth.filter((r) => (r.workHours || 0) > 0).length;
  summary.averageWorkHours = workedEntries
    ? Number((summary.totalWorkHours / workedEntries).toFixed(2))
    : 0;

  return {
    today: todayRecord ? formatRecord(todayRecord, todayDate) : null,
    todayDateKey: nowKey,
    timezone: ATTENDANCE_RULES.TIMEZONE,
    rules: ATTENDANCE_RULES,
    summary,
    calendarRecords: enrichedMonth,
    items: pagedRecords.map((r) => formatRecord(r, todayDate)),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function listAttendance(query = {}, requesterUser, requesterEmployee) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 15));
  const todayDate = normalizeAttendanceDate(new Date());

  const empScopeFilter = { status: { $in: ['ACTIVE', 'ON_LEAVE'] } };
  if (requesterUser.role === ROLES.MANAGER) {
    if (!requesterEmployee) {
      throw new ApiError(403, 'Manager profile not linked', 'FORBIDDEN');
    }
    empScopeFilter.managerId = requesterEmployee._id;
  } else if (query.departmentId) {
    empScopeFilter.departmentId = query.departmentId;
  }

  const scopedEmployees = await Employee.find(empScopeFilter)
    .populate('departmentId', 'name code')
    .select('firstName lastName employeeCode designation departmentId status profileImage');

  const scopedEmployeeIds = scopedEmployees.map((e) => e._id);
  const filter = {};

  if (query.employeeId) {
    const allowed = scopedEmployeeIds.some((id) => id.toString() === query.employeeId);
    if (requesterUser.role === ROLES.MANAGER && !allowed) {
      throw new ApiError(403, 'Access denied for employee outside your team', 'FORBIDDEN');
    }
    filter.employeeId = query.employeeId;
  } else {
    filter.employeeId = { $in: scopedEmployeeIds };
  }

  let singleDate = null;
  if (query.date) {
    singleDate = normalizeAttendanceDate(query.date);
    filter.date = singleDate;
  } else if (query.startDate || query.endDate) {
    filter.date = {};
    if (query.startDate) filter.date.$gte = normalizeAttendanceDate(query.startDate);
    if (query.endDate) filter.date.$lte = normalizeAttendanceDate(query.endDate);
  } else if (query.month && query.year) {
    const { startDate, endDate } = getMonthBoundaries(query.month, query.year);
    filter.date = { $gte: startDate, $lte: endDate };
  }

  if (query.status) {
    filter.status = query.status;
  }
  if (query.incompleteOnly === 'true') {
    filter.checkIn = { $ne: null };
    filter.checkOut = null;
    filter.date = filter.date || { $lt: todayDate };
  }

  const [allMatching, items, total] = await Promise.all([
    Attendance.find(filter).select('employeeId status checkIn checkOut date workHours'),
    Attendance.find(filter)
      .populate({
        path: 'employeeId',
        select: 'firstName lastName employeeCode designation departmentId profileImage',
        populate: { path: 'departmentId', select: 'name code' },
      })
      .sort({ date: -1, checkIn: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Attendance.countDocuments(filter),
  ]);

  const presentIds = new Set(allMatching.map((r) => r.employeeId.toString()));
  const absentEmployees = singleDate
    ? scopedEmployees.filter((e) => !presentIds.has(e._id.toString()))
    : [];

  const summary = allMatching.reduce(
    (acc, r) => {
      if (r.status === 'PRESENT') acc.present += 1;
      else if (r.status === 'LATE') acc.late += 1;
      else if (r.status === 'HALF_DAY') acc.halfDay += 1;
      else if (r.status === 'ON_LEAVE') acc.onLeave += 1;
      else if (r.status === 'ABSENT') acc.absent += 1;
      if (r.checkIn && !r.checkOut && new Date(r.date).getTime() < todayDate.getTime()) {
        acc.incomplete += 1;
      }
      return acc;
    },
    {
      present: 0,
      late: 0,
      halfDay: 0,
      onLeave: 0,
      absent: 0,
      unmarkedAbsent: absentEmployees.length,
      incomplete: 0,
      totalActiveScope: scopedEmployees.length,
    }
  );

  return {
    items: items.map((r) => formatRecord(r, todayDate)),
    summary,
    absentEmployees,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getAttendanceById(id, requesterUser, requesterEmployee) {
  const record = await Attendance.findById(id).populate({
    path: 'employeeId',
    select: 'firstName lastName employeeCode designation managerId departmentId',
    populate: { path: 'departmentId', select: 'name code' },
  });

  if (!record) {
    throw new ApiError(404, 'Attendance record not found', 'NOT_FOUND');
  }

  if (requesterUser.role !== ROLES.ADMIN) {
    const isSelf =
      requesterEmployee && record.employeeId._id.toString() === requesterEmployee._id.toString();
    const isDirectManager =
      requesterUser.role === ROLES.MANAGER &&
      requesterEmployee &&
      record.employeeId.managerId?.toString() === requesterEmployee._id.toString();

    if (!isSelf && !isDirectManager) {
      throw new ApiError(403, 'Access denied to this attendance record', 'FORBIDDEN');
    }
  }

  return formatRecord(record, normalizeAttendanceDate(new Date()));
}

export async function recordManualAttendance(payload, adminUser) {
  const employee = await Employee.findById(payload.employeeId);
  if (!employee) {
    throw new ApiError(404, 'Employee not found', 'NOT_FOUND');
  }

  const date = normalizeAttendanceDate(payload.date);
  const checkIn = payload.checkIn ? new Date(payload.checkIn) : null;
  const checkOut = payload.checkOut ? new Date(payload.checkOut) : null;

  if (checkIn && checkOut && checkOut < checkIn) {
    throw new ApiError(400, 'Check-out time cannot be earlier than check-in time', 'INVALID_TIME');
  }

  const workHours =
    checkIn && checkOut ? calculateWorkingHours(checkIn, checkOut) : 0;

  const record = await Attendance.findOneAndUpdate(
    { employeeId: employee._id, date },
    {
      employeeId: employee._id,
      date,
      status: payload.status,
      checkIn,
      checkOut,
      workHours,
      notes: payload.notes || '',
      markedBy: adminUser._id,
    },
    { upsert: true, new: true, runValidators: true }
  ).populate({
    path: 'employeeId',
    select: 'firstName lastName employeeCode designation departmentId',
    populate: { path: 'departmentId', select: 'name code' },
  });

  return formatRecord(record, normalizeAttendanceDate(new Date()));
}

export async function getMonthlyReport(query = {}, requesterUser, requesterEmployee) {
  const nowKey = toTimezoneDateKey(new Date());
  const [defaultYear, defaultMonth] = nowKey.split('-').map(Number);

  const month = Number(query.month) || defaultMonth;
  const year = Number(query.year) || defaultYear;
  const { startDate, endDate } = getMonthBoundaries(month, year);
  const todayDate = normalizeAttendanceDate(new Date());

  const empFilter = { status: { $in: ['ACTIVE', 'ON_LEAVE'] } };
  if (requesterUser.role === ROLES.MANAGER) {
    if (!requesterEmployee) {
      throw new ApiError(403, 'Manager profile not linked', 'FORBIDDEN');
    }
    empFilter.managerId = requesterEmployee._id;
  } else if (query.departmentId) {
    empFilter.departmentId = query.departmentId;
  }

  const employees = await Employee.find(empFilter)
    .populate('departmentId', 'name code')
    .sort({ employeeCode: 1 });

  const empIds = employees.map((e) => e._id);
  const records = await Attendance.find({
    employeeId: { $in: empIds },
    date: { $gte: startDate, $lte: endDate },
  }).sort({ date: 1 });

  const byEmp = {};
  const byDay = {};

  records.forEach((rec) => {
    const eId = rec.employeeId.toString();
    if (!byEmp[eId]) byEmp[eId] = [];
    const formatted = formatRecord(rec, todayDate);
    byEmp[eId].push(formatted);

    const dk = formatted.dateKey;
    if (!byDay[dk]) {
      byDay[dk] = { date: dk, day: dk.slice(8, 10), present: 0, late: 0, halfDay: 0, absent: 0 };
    }
    if (formatted.status === 'PRESENT') byDay[dk].present += 1;
    else if (formatted.status === 'LATE') byDay[dk].late += 1;
    else if (formatted.status === 'HALF_DAY') byDay[dk].halfDay += 1;
    else if (formatted.status === 'ABSENT' || formatted.status === 'ON_LEAVE') byDay[dk].absent += 1;
  });

  const employeeRows = employees.map((emp) => {
    const logs = byEmp[emp._id.toString()] || [];
    const stats = logs.reduce(
      (acc, l) => {
        if (l.status === 'PRESENT') acc.presentDays += 1;
        else if (l.status === 'LATE') acc.lateDays += 1;
        else if (l.status === 'HALF_DAY') acc.halfDays += 1;
        else if (l.status === 'ABSENT') acc.absentDays += 1;
        else if (l.status === 'ON_LEAVE') acc.onLeaveDays += 1;
        if (l.isIncomplete) acc.incompleteDays += 1;
        acc.totalWorkHours = Number((acc.totalWorkHours + (l.workHours || 0)).toFixed(2));
        return acc;
      },
      {
        presentDays: 0,
        lateDays: 0,
        halfDays: 0,
        absentDays: 0,
        onLeaveDays: 0,
        incompleteDays: 0,
        totalWorkHours: 0,
      }
    );

    const attended = stats.presentDays + stats.lateDays + stats.halfDays * 0.5;
    const totalLogged = logs.length || 1;
    return {
      employeeId: emp._id,
      employeeCode: emp.employeeCode,
      fullName: `${emp.firstName} ${emp.lastName}`,
      department: emp.departmentId?.name || '—',
      designation: emp.designation,
      ...stats,
      attendanceRate: Math.round((attended / totalLogged) * 100),
    };
  });

  return {
    month,
    year,
    timezone: ATTENDANCE_RULES.TIMEZONE,
    employeeRows,
    dailyTrend: Object.values(byDay).sort((a, b) => a.date.localeCompare(b.date)),
  };
}

