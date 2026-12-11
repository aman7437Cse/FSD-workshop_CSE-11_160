import { ROLES } from '../config/constants.js';
import { Attendance } from '../models/Attendance.js';
import { Department } from '../models/Department.js';
import { Employee } from '../models/Employee.js';
import { Leave } from '../models/Leave.js';
import { LeavePolicy } from '../models/LeavePolicy.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { createAndEmitNotification } from './notificationService.js';
import {
  getMonthBoundaries,
  normalizeAttendanceDate,
  toTimezoneDateKey,
} from '../utils/attendanceDateUtils.js';

export async function getOrCreatePolicy() {
  let policy = await LeavePolicy.findOne({ key: 'DEFAULT' });
  if (!policy) {
    policy = await LeavePolicy.create({ key: 'DEFAULT' });
  }
  return policy;
}

export async function updatePolicy(payload, adminUser) {
  const policy = await getOrCreatePolicy();
  if (payload.defaultBalances) {
    policy.defaultBalances = {
      ...policy.defaultBalances.toObject(),
      ...payload.defaultBalances,
    };
  }
  if (payload.allowPastDates !== undefined) policy.allowPastDates = payload.allowPastDates;
  if (payload.maxPastDaysAllowed !== undefined) {
    policy.maxPastDaysAllowed = payload.maxPastDaysAllowed;
  }
  if (payload.excludeWeekends !== undefined) policy.excludeWeekends = payload.excludeWeekends;
  if (payload.maxConsecutiveDays !== undefined) {
    policy.maxConsecutiveDays = payload.maxConsecutiveDays;
  }
  policy.updatedBy = adminUser._id;
  await policy.save();
  return policy;
}

export function enumerateLeaveDates(startDate, endDate, excludeWeekends = true) {
  const dates = [];
  const cursor = new Date(startDate);
  while (cursor <= endDate) {
    const day = cursor.getUTCDay();
    if (!excludeWeekends || (day !== 0 && day !== 6)) {
      dates.push(new Date(cursor));
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

export async function applyLeave(employee, requesterUser, payload) {
  if (!employee) {
    throw new ApiError(403, 'Employee profile required to apply for leave', 'FORBIDDEN');
  }

  const policy = await getOrCreatePolicy();
  const startDate = normalizeAttendanceDate(payload.startDate);
  const endDate = normalizeAttendanceDate(payload.endDate);

  if (endDate < startDate) {
    throw new ApiError(400, 'Start date cannot be after end date', 'INVALID_DATE_RANGE');
  }

  const todayDate = normalizeAttendanceDate(new Date());
  if (startDate < todayDate) {
    if (!policy.allowPastDates) {
      throw new ApiError(
        400,
        'Applying for past dates is disabled under current leave policy',
        'PAST_DATE_DISALLOWED'
      );
    }
    const daysInPast = Math.round((todayDate.getTime() - startDate.getTime()) / 86400000);
    if (daysInPast > policy.maxPastDaysAllowed) {
      throw new ApiError(
        400,
        `Backdated leave applications cannot exceed ${policy.maxPastDaysAllowed} day(s)`,
        'PAST_DATE_LIMIT_EXCEEDED'
      );
    }
  }

  const leaveDays = enumerateLeaveDates(startDate, endDate, policy.excludeWeekends);
  const totalDays = leaveDays.length;

  if (totalDays <= 0) {
    throw new ApiError(
      400,
      'Selected date range contains zero working leave days',
      'ZERO_WORKING_DAYS'
    );
  }

  if (totalDays > policy.maxConsecutiveDays) {
    throw new ApiError(
      400,
      `Leave duration (${totalDays}d) exceeds policy limit of ${policy.maxConsecutiveDays} days`,
      'DURATION_LIMIT_EXCEEDED'
    );
  }

  // Overlap check with active PENDING or APPROVED requests
  const overlap = await Leave.findOne({
    employeeId: employee._id,
    status: { $in: ['PENDING', 'APPROVED'] },
    startDate: { $lte: endDate },
    endDate: { $gte: startDate },
  });

  if (overlap) {
    throw new ApiError(
      409,
      'You already have an overlapping pending or approved leave request for these dates',
      'OVERLAPPING_LEAVE'
    );
  }

  const balanceKey = payload.leaveType.toLowerCase();
  const currentBalance = employee.leaveBalances?.[balanceKey] ?? 0;
  if (currentBalance < totalDays) {
    throw new ApiError(
      400,
      `Insufficient ${payload.leaveType} leave balance. Available: ${currentBalance}d, Requested: ${totalDays}d`,
      'INSUFFICIENT_BALANCE'
    );
  }

  const applicantName = `${employee.firstName} ${employee.lastName}`;
  const leave = await Leave.create({
    employeeId: employee._id,
    leaveType: payload.leaveType,
    startDate,
    endDate,
    totalDays,
    reason: payload.reason,
    status: 'PENDING',
    balanceDeducted: false,
    history: [
      {
        status: 'PENDING',
        actionBy: employee._id,
        actionByName: applicantName,
        role: requesterUser.role,
        comment: 'Leave application submitted',
        timestamp: new Date(),
      },
    ],
  });

  // Notify manager (or Admin if top-level)
  if (employee.managerId) {
    const manager = await Employee.findById(employee.managerId).select('userId');
    if (manager?.userId) {
      await createAndEmitNotification({
        recipientId: manager.userId,
        type: 'LEAVE_APPLIED',
        title: `New Leave Request from ${applicantName}`,
        message: `${applicantName} requested ${totalDays} day(s) of ${payload.leaveType} leave (${payload.startDate} to ${payload.endDate}).`,
        relatedEntity: { model: 'Leave', id: leave._id },
      });
    }
  } else {
    const admins = await User.find({ role: ROLES.ADMIN, isActive: true }).select('_id');
    for (const a of admins) {
      await createAndEmitNotification({
        recipientId: a._id,
        type: 'LEAVE_APPLIED',
        title: `New Leave Request from ${applicantName}`,
        message: `${applicantName} requested ${totalDays} day(s) of ${payload.leaveType} leave.`,
        relatedEntity: { model: 'Leave', id: leave._id },
      });
    }
  }

  await leave.populate({
    path: 'employeeId',
    select: 'firstName lastName employeeCode designation departmentId leaveBalances',
    populate: { path: 'departmentId', select: 'name code' },
  });

  return leave;
}

export async function getMyLeaves(employee, query = {}) {
  if (!employee) {
    throw new ApiError(403, 'Employee profile not linked', 'FORBIDDEN');
  }

  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 15));

  const filter = { employeeId: employee._id };
  if (query.status) filter.status = query.status;
  if (query.leaveType) filter.leaveType = query.leaveType;
  if (query.year) {
    filter.startDate = {
      $gte: new Date(Date.UTC(Number(query.year), 0, 1)),
      $lte: new Date(Date.UTC(Number(query.year), 11, 31, 23, 59, 59, 999)),
    };
  }

  const [freshEmp, policy, items, total] = await Promise.all([
    Employee.findById(employee._id).select('leaveBalances'),
    getOrCreatePolicy(),
    Leave.find(filter)
      .populate('reviewedBy', 'firstName lastName employeeCode')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Leave.countDocuments(filter),
  ]);

  return {
    leaveBalances: freshEmp?.leaveBalances || employee.leaveBalances,
    policy,
    items,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function listLeaves(query = {}, requesterUser, requesterEmployee) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 15));

  const empScopeFilter = {};
  if (requesterUser.role === ROLES.MANAGER) {
    if (!requesterEmployee) {
      throw new ApiError(403, 'Manager profile not linked', 'FORBIDDEN');
    }
    empScopeFilter.managerId = requesterEmployee._id;
  } else if (query.departmentId) {
    empScopeFilter.departmentId = query.departmentId;
  }

  let scopedEmpIds = null;
  if (Object.keys(empScopeFilter).length > 0) {
    scopedEmpIds = await Employee.find(empScopeFilter).distinct('_id');
  }

  const filter = {};
  if (query.employeeId) {
    if (
      scopedEmpIds &&
      !scopedEmpIds.some((id) => id.toString() === query.employeeId)
    ) {
      throw new ApiError(403, 'Access denied for employee outside your scope', 'FORBIDDEN');
    }
    filter.employeeId = query.employeeId;
  } else if (scopedEmpIds) {
    filter.employeeId = { $in: scopedEmpIds };
  }

  if (query.status) filter.status = query.status;
  if (query.leaveType) filter.leaveType = query.leaveType;
  if (query.month && query.year) {
    const { startDate, endDate } = getMonthBoundaries(query.month, query.year);
    filter.startDate = { $lte: endDate };
    filter.endDate = { $gte: startDate };
  }

  const [items, total, pendingCount] = await Promise.all([
    Leave.find(filter)
      .populate({
        path: 'employeeId',
        select: 'firstName lastName employeeCode designation departmentId leaveBalances profileImage managerId',
        populate: { path: 'departmentId', select: 'name code' },
      })
      .populate('reviewedBy', 'firstName lastName employeeCode')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Leave.countDocuments(filter),
    Leave.countDocuments({
      ...(scopedEmpIds ? { employeeId: { $in: scopedEmpIds } } : {}),
      status: 'PENDING',
    }),
  ]);

  let departmentStats = [];
  if (requesterUser.role === ROLES.ADMIN) {
    const [departments, allEmps, allLeaves] = await Promise.all([
      Department.find().select('name code').lean(),
      Employee.find().select('departmentId').lean(),
      Leave.find().select('employeeId status totalDays leaveType').lean(),
    ]);

    const empDeptMap = {};
    allEmps.forEach((e) => {
      if (e.departmentId) empDeptMap[e._id.toString()] = e.departmentId.toString();
    });

    const statsMap = {};
    departments.forEach((d) => {
      statsMap[d._id.toString()] = {
        departmentId: d._id,
        name: d.name,
        code: d.code,
        totalRequests: 0,
        pending: 0,
        approved: 0,
        rejected: 0,
        approvedDays: 0,
      };
    });

    allLeaves.forEach((lv) => {
      const dId = empDeptMap[lv.employeeId?.toString()];
      if (!dId || !statsMap[dId]) return;
      statsMap[dId].totalRequests += 1;
      if (lv.status === 'PENDING') statsMap[dId].pending += 1;
      if (lv.status === 'APPROVED') {
        statsMap[dId].approved += 1;
        statsMap[dId].approvedDays += lv.totalDays;
      }
      if (lv.status === 'REJECTED') statsMap[dId].rejected += 1;
    });

    departmentStats = Object.values(statsMap);
  }

  return {
    items,
    pendingCount,
    departmentStats,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getLeaveById(id, requesterUser, requesterEmployee) {
  const leave = await Leave.findById(id)
    .populate({
      path: 'employeeId',
      select: 'firstName lastName employeeCode designation departmentId managerId leaveBalances profileImage',
      populate: { path: 'departmentId', select: 'name code' },
    })
    .populate('reviewedBy', 'firstName lastName employeeCode designation');

  if (!leave) {
    throw new ApiError(404, 'Leave request not found', 'NOT_FOUND');
  }

  if (requesterUser.role !== ROLES.ADMIN) {
    const isSelf =
      requesterEmployee && leave.employeeId._id.toString() === requesterEmployee._id.toString();
    const isDirectManager =
      requesterUser.role === ROLES.MANAGER &&
      requesterEmployee &&
      leave.employeeId.managerId?.toString() === requesterEmployee._id.toString();

    if (!isSelf && !isDirectManager) {
      throw new ApiError(403, 'Access denied to this leave request', 'FORBIDDEN');
    }
  }

  return leave;
}

export async function updateLeaveStatus(
  id,
  { status, reviewComment = '' },
  reviewerUser,
  reviewerEmployee
) {
  const leave = await Leave.findById(id);
  if (!leave) {
    throw new ApiError(404, 'Leave request not found', 'NOT_FOUND');
  }

  if (leave.status !== 'PENDING') {
    throw new ApiError(
      400,
      `Cannot ${status.toLowerCase()} a request that is already ${leave.status}`,
      'INVALID_STATE_TRANSITION'
    );
  }

  const applicant = await Employee.findById(leave.employeeId);
  if (!applicant) {
    throw new ApiError(404, 'Applicant employee record not found', 'NOT_FOUND');
  }

  if (reviewerEmployee && applicant._id.equals(reviewerEmployee._id)) {
    throw new ApiError(
      403,
      'Employees and managers cannot approve or reject their own leave requests',
      'SELF_APPROVAL_FORBIDDEN'
    );
  }

  if (reviewerUser.role === ROLES.MANAGER) {
    if (!reviewerEmployee || !applicant.managerId || !applicant.managerId.equals(reviewerEmployee._id)) {
      throw new ApiError(
        403,
        'Access denied: managers can only review requests from direct reports',
        'FORBIDDEN'
      );
    }
  }

  if (status === 'REJECTED' && !reviewComment.trim()) {
    throw new ApiError(422, 'Rejection remarks are required when rejecting leave', 'REMARKS_REQUIRED');
  }

  const policy = await getOrCreatePolicy();

  if (status === 'APPROVED') {
    if (leave.balanceDeducted) {
      throw new ApiError(409, 'Leave balance has already been deducted for this request', 'ALREADY_DEDUCTED');
    }

    const balanceKey = leave.leaveType.toLowerCase();
    const updatedEmp = await Employee.findOneAndUpdate(
      {
        _id: applicant._id,
        [`leaveBalances.${balanceKey}`]: { $gte: leave.totalDays },
      },
      {
        $inc: { [`leaveBalances.${balanceKey}`]: -leave.totalDays },
      },
      { new: true }
    );

    if (!updatedEmp) {
      throw new ApiError(
        400,
        `Insufficient ${leave.leaveType} leave balance to approve this request`,
        'INSUFFICIENT_BALANCE'
      );
    }

    leave.balanceDeducted = true;

    // Sync ON_LEAVE attendance records for approved dates if no checkIn exists
    const dates = enumerateLeaveDates(leave.startDate, leave.endDate, policy.excludeWeekends);
    for (const d of dates) {
      const existingAtt = await Attendance.findOne({ employeeId: applicant._id, date: d });
      if (!existingAtt) {
        await Attendance.create({
          employeeId: applicant._id,
          date: d,
          checkIn: null,
          checkOut: null,
          workHours: 0,
          status: 'ON_LEAVE',
          notes: `Approved ${leave.leaveType} leave`,
          markedBy: reviewerUser._id,
        });
      }
    }
  }

  const reviewerName = reviewerEmployee
    ? `${reviewerEmployee.firstName} ${reviewerEmployee.lastName}`
    : reviewerUser.email;

  leave.status = status;
  leave.reviewComment = reviewComment.trim();
  leave.reviewedBy = reviewerEmployee?._id || null;
  leave.reviewedAt = new Date();
  leave.history.push({
    status,
    actionBy: reviewerEmployee?._id || null,
    actionByName: reviewerName,
    role: reviewerUser.role,
    comment: reviewComment.trim() || `Leave ${status.toLowerCase()}`,
    timestamp: new Date(),
  });

  await leave.save();

  await createAndEmitNotification({
    recipientId: applicant.userId,
    type: status === 'APPROVED' ? 'LEAVE_APPROVED' : 'LEAVE_REJECTED',
    title: `Leave Request ${status === 'APPROVED' ? 'Approved' : 'Rejected'}`,
    message: `Your ${leave.leaveType} leave (${leave.totalDays}d) was ${status.toLowerCase()} by ${reviewerName}.`,
    relatedEntity: { model: 'Leave', id: leave._id },
  });

  await leave.populate([
    {
      path: 'employeeId',
      select: 'firstName lastName employeeCode designation departmentId leaveBalances',
      populate: { path: 'departmentId', select: 'name code' },
    },
    { path: 'reviewedBy', select: 'firstName lastName employeeCode' },
  ]);

  return leave;
}

export async function cancelLeave(id, requesterUser, requesterEmployee) {
  const leave = await Leave.findById(id);
  if (!leave) {
    throw new ApiError(404, 'Leave request not found', 'NOT_FOUND');
  }

  const isAdmin = requesterUser.role === ROLES.ADMIN;
  const isOwner = requesterEmployee && leave.employeeId.equals(requesterEmployee._id);

  if (!isAdmin && !isOwner) {
    throw new ApiError(403, 'You are not authorized to cancel this leave request', 'FORBIDDEN');
  }

  if (leave.status === 'CANCELLED' || leave.status === 'REJECTED') {
    throw new ApiError(400, `Leave is already ${leave.status.toLowerCase()}`, 'INVALID_STATE');
  }

  if (!isAdmin && leave.status !== 'PENDING') {
    throw new ApiError(
      400,
      'Only pending leave requests can be cancelled by employees. Contact HR for approved leaves.',
      'CANCEL_PENDING_ONLY'
    );
  }

  // Refund balance if previously deducted on APPROVED leave
  if (leave.status === 'APPROVED' && leave.balanceDeducted) {
    const balanceKey = leave.leaveType.toLowerCase();
    await Employee.findByIdAndUpdate(leave.employeeId, {
      $inc: { [`leaveBalances.${balanceKey}`]: leave.totalDays },
    });
    leave.balanceDeducted = false;

    await Attendance.deleteMany({
      employeeId: leave.employeeId,
      date: { $gte: leave.startDate, $lte: leave.endDate },
      status: 'ON_LEAVE',
      checkIn: null,
    });
  }

  const actorName = requesterEmployee
    ? `${requesterEmployee.firstName} ${requesterEmployee.lastName}`
    : requesterUser.email;

  leave.status = 'CANCELLED';
  leave.cancelledAt = new Date();
  leave.history.push({
    status: 'CANCELLED',
    actionBy: requesterEmployee?._id || null,
    actionByName: actorName,
    role: requesterUser.role,
    comment: 'Leave request cancelled',
    timestamp: new Date(),
  });

  await leave.save();
  return leave;
}

export async function getLeaveCalendar(query = {}, requesterUser, requesterEmployee) {
  const nowKey = toTimezoneDateKey(new Date());
  const [defaultYear, defaultMonth] = nowKey.split('-').map(Number);

  const month = Number(query.month) || defaultMonth;
  const year = Number(query.year) || defaultYear;
  const { startDate, endDate } = getMonthBoundaries(month, year);

  const empFilter = {};
  if (requesterUser.role === ROLES.MANAGER) {
    if (requesterEmployee) {
      empFilter.$or = [{ managerId: requesterEmployee._id }, { _id: requesterEmployee._id }];
    }
  } else if (requesterUser.role === ROLES.EMPLOYEE && requesterEmployee) {
    empFilter.departmentId = requesterEmployee.departmentId;
  } else if (query.departmentId) {
    empFilter.departmentId = query.departmentId;
  }

  const scopedEmpIds =
    Object.keys(empFilter).length > 0 ? await Employee.find(empFilter).distinct('_id') : null;

  const filter = {
    status: query.status ? query.status : { $in: ['APPROVED', 'PENDING'] },
    startDate: { $lte: endDate },
    endDate: { $gte: startDate },
  };
  if (requesterUser.role === ROLES.EMPLOYEE) {
    filter.$or = [
      { employeeId: requesterEmployee?._id },
      { employeeId: { $in: scopedEmpIds || [] }, status: 'APPROVED' },
    ];
  } else if (scopedEmpIds) {
    filter.employeeId = { $in: scopedEmpIds };
  }

  const entries = await Leave.find(filter)
    .populate({
      path: 'employeeId',
      select: 'firstName lastName employeeCode designation departmentId profileImage',
      populate: { path: 'departmentId', select: 'name code' },
    })
    .sort({ startDate: 1 });

  return {
    month,
    year,
    entries,
  };
}

export async function updateEmployeeLeaveBalances(employeeId, balances) {
  const emp = await Employee.findByIdAndUpdate(
    employeeId,
    {
      $set: {
        'leaveBalances.casual': balances.casual,
        'leaveBalances.sick': balances.sick,
        'leaveBalances.earned': balances.earned,
      },
    },
    { new: true, runValidators: true }
  ).select('firstName lastName employeeCode leaveBalances');

  if (!emp) {
    throw new ApiError(404, 'Employee not found', 'NOT_FOUND');
  }
  return emp;
}

