import { ROLES } from '../config/constants.js';
import { Attendance } from '../models/Attendance.js';
import { Employee } from '../models/Employee.js';
import { Leave } from '../models/Leave.js';
import { Payroll } from '../models/Payroll.js';
import { ApiError } from '../utils/ApiError.js';
import { getMonthBoundaries } from '../utils/attendanceDateUtils.js';
import { createAndEmitNotification } from './notificationService.js';

export function countWorkingDaysInMonth(month, year) {
  const { startDate, endDate } = getMonthBoundaries(month, year);
  const cursor = new Date(startDate);
  let count = 0;
  while (cursor <= endDate) {
    const d = cursor.getUTCDay();
    if (d !== 0 && d !== 6) count += 1;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return Math.max(1, count);
}

/**
 * Pure server-side payroll computation using configured components.
 * Gross Salary = Basic Salary + Allowances (HRA + Travel + Other Allowances + Bonus)
 * Net Salary   = Gross Salary - Total Deductions
 */
export function computePayrollBreakdown(structure = {}, adjustments = {}) {
  const basic = Number(structure.basic || 0);
  const hra = Number(structure.hra || 0);
  const travelAllowance = Number(structure.travelAllowance || 0);
  const otherAllowances = Number(structure.otherAllowances ?? structure.allowances ?? 0);
  const bonus = Number(adjustments.bonus || 0);

  const totalAllowances = hra + travelAllowance + otherAllowances + bonus;
  const grossPay = basic + totalAllowances;

  const tax = Number(structure.taxDeduction || 0);
  const pf = Number(structure.pfDeduction || 0);
  const unpaidLeaveDeduction = Number(adjustments.unpaidLeaveDeduction || 0);
  const other = Number(structure.otherDeductions || 0) + Number(adjustments.otherDeduction || 0);

  const totalDeductions = tax + pf + unpaidLeaveDeduction + other;
  const netPay = Math.max(0, grossPay - totalDeductions);

  return {
    earnings: { basic, hra, travelAllowance, otherAllowances, bonus },
    deductions: { tax, pf, unpaidLeaveDeduction, other },
    totalAllowances,
    grossPay,
    totalDeductions,
    netPay,
  };
}

export async function generateMonthlyPayroll({ month, year, employeeIds = [], autoPublish = false }, adminUser) {
  const { startDate, endDate } = getMonthBoundaries(month, year);
  const workingDays = countWorkingDaysInMonth(month, year);

  const empFilter = { status: { $in: ['ACTIVE', 'ON_LEAVE'] } };
  if (employeeIds.length > 0) {
    empFilter._id = { $in: employeeIds };
  }

  const employees = await Employee.find(empFilter)
    .select('+salaryStructure +bankDetails')
    .populate('departmentId', 'name code');

  if (employees.length === 0) {
    throw new ApiError(404, 'No eligible active employees found for payroll generation', 'NOT_FOUND');
  }

  const existingPayrolls = await Payroll.find({
    month,
    year,
    employeeId: { $in: employees.map((e) => e._id) },
  }).select('employeeId');

  const existingSet = new Set(existingPayrolls.map((p) => p.employeeId.toString()));

  const generated = [];
  const skipped = [];

  for (const emp of employees) {
    if (existingSet.has(emp._id.toString())) {
      skipped.push({
        employeeId: emp._id,
        employeeCode: emp.employeeCode,
        fullName: `${emp.firstName} ${emp.lastName}`,
        reason: `Payroll already generated for ${month}/${year}`,
      });
      continue;
    }

    const [attLogs, approvedLeaves] = await Promise.all([
      Attendance.find({
        employeeId: emp._id,
        date: { $gte: startDate, $lte: endDate },
      }),
      Leave.find({
        employeeId: emp._id,
        status: 'APPROVED',
        startDate: { $lte: endDate },
        endDate: { $gte: startDate },
      }),
    ]);

    const presentDays = attLogs.reduce((sum, log) => {
      if (log.status === 'PRESENT' || log.status === 'LATE') return sum + 1;
      if (log.status === 'HALF_DAY') return sum + 0.5;
      return sum;
    }, 0);

    const paidLeaveDays = approvedLeaves.reduce((sum, lv) => sum + (lv.totalDays || 0), 0);

    const structure = emp.salaryStructure?.toObject?.() || emp.salaryStructure || {};
    const snapshot = {
      basic: Number(structure.basic || 0),
      hra: Number(structure.hra || 0),
      travelAllowance: Number(structure.travelAllowance || 0),
      otherAllowances: Number(structure.otherAllowances ?? structure.allowances ?? 0),
      taxDeduction: Number(structure.taxDeduction || 0),
      pfDeduction: Number(structure.pfDeduction || 0),
      otherDeductions: Number(structure.otherDeductions || 0),
    };

    const computed = computePayrollBreakdown(snapshot);

    const status = autoPublish ? 'PROCESSED' : 'DRAFT';
    const doc = await Payroll.create({
      employeeId: emp._id,
      month,
      year,
      payPeriodStart: startDate,
      payPeriodEnd: endDate,
      workingDays,
      presentDays,
      paidLeaveDays,
      unpaidLeaveDays: 0,
      earnings: computed.earnings,
      deductions: computed.deductions,
      salaryStructureSnapshot: snapshot,
      totalAllowances: computed.totalAllowances,
      grossPay: computed.grossPay,
      totalDeductions: computed.totalDeductions,
      netPay: computed.netPay,
      isIllustrativeCalculation: true,
      status,
      generatedBy: adminUser._id,
    });

    await doc.populate({
      path: 'employeeId',
      select: 'firstName lastName employeeCode designation departmentId profileImage',
      populate: { path: 'departmentId', select: 'name code' },
    });

    generated.push(doc);

    if (status === 'PROCESSED') {
      await createAndEmitNotification({
        recipientId: emp.userId,
        type: 'PAYROLL_PROCESSED',
        title: `Payslip Ready (${month}/${year})`,
        message: `Your monthly salary slip for ${month}/${year} has been published.`,
        relatedEntity: { model: 'Payroll', id: doc._id },
      });
    }
  }

  if (generated.length > 0) {
    await createAndEmitNotification({
      recipientId: adminUser._id,
      type: 'PAYROLL_PROCESSED',
      title: `Payroll Generated (${month}/${year})`,
      message: `Generated ${generated.length} ${autoPublish ? 'processed' : 'draft'} payroll record(s) for ${month}/${year}.`,
      relatedEntity: { model: 'Payroll', id: generated[0]._id },
    });
  }

  return {
    generatedCount: generated.length,
    skippedCount: skipped.length,
    records: generated,
    skipped,
  };
}

export async function listPayroll(query = {}) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 15));

  const filter = {};
  if (query.month) filter.month = Number(query.month);
  if (query.year) filter.year = Number(query.year);
  if (query.status) filter.status = query.status;

  if (query.employeeId) {
    filter.employeeId = query.employeeId;
  } else if (query.departmentId) {
    const deptEmpIds = await Employee.find({ departmentId: query.departmentId }).distinct('_id');
    filter.employeeId = { $in: deptEmpIds };
  }

  const [allMatching, items, total] = await Promise.all([
    Payroll.find(filter).select('grossPay totalDeductions netPay status'),
    Payroll.find(filter)
      .populate({
        path: 'employeeId',
        select: 'firstName lastName employeeCode designation departmentId profileImage',
        populate: { path: 'departmentId', select: 'name code' },
      })
      .sort({ year: -1, month: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Payroll.countDocuments(filter),
  ]);

  const periodTotals = allMatching.reduce(
    (acc, p) => {
      acc.totalGross += p.grossPay || 0;
      acc.totalDeductions += p.totalDeductions || 0;
      acc.totalNet += p.netPay || 0;
      if (p.status === 'PAID') acc.paidCount += 1;
      else if (p.status === 'PROCESSED') acc.processedCount += 1;
      else acc.draftCount += 1;
      return acc;
    },
    { totalGross: 0, totalDeductions: 0, totalNet: 0, paidCount: 0, processedCount: 0, draftCount: 0 }
  );

  return {
    items,
    periodTotals,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getMyPayroll(employee, query = {}) {
  if (!employee) {
    throw new ApiError(403, 'Employee profile not linked', 'FORBIDDEN');
  }

  const empDoc = await Employee.findById(employee._id).select('+salaryStructure');
  const filter = {
    employeeId: employee._id,
    status: { $in: ['PROCESSED', 'PAID'] },
  };
  if (query.year) filter.year = Number(query.year);

  const items = await Payroll.find(filter)
    .populate({
      path: 'employeeId',
      select: 'firstName lastName employeeCode designation departmentId profileImage',
      populate: { path: 'departmentId', select: 'name code' },
    })
    .sort({ year: -1, month: -1 });

  const structure = empDoc?.salaryStructure?.toObject?.() || empDoc?.salaryStructure || {};
  const preview = computePayrollBreakdown(structure);

  return {
    salaryStructure: {
      ...structure,
      totalAllowances: preview.totalAllowances,
      estimatedGross: preview.grossPay,
      estimatedDeductions: preview.totalDeductions,
      estimatedNet: preview.netPay,
    },
    items,
  };
}

export async function getPayrollById(id, requesterUser, requesterEmployee) {
  const payroll = await Payroll.findById(id).populate({
    path: 'employeeId',
    select: 'firstName lastName employeeCode designation departmentId userId profileImage',
    populate: { path: 'departmentId', select: 'name code' },
  });

  if (!payroll) {
    throw new ApiError(404, 'Payroll record not found', 'NOT_FOUND');
  }

  if (requesterUser.role !== ROLES.ADMIN) {
    const isOwner =
      requesterEmployee && payroll.employeeId._id.toString() === requesterEmployee._id.toString();
    if (!isOwner) {
      throw new ApiError(403, 'Access denied to another employee’s payroll record', 'FORBIDDEN');
    }
    if (payroll.status === 'DRAFT') {
      throw new ApiError(403, 'Draft payroll slips are not yet published', 'FORBIDDEN');
    }
  }

  return payroll;
}

export async function updatePayrollRecord(id, payload) {
  const payroll = await Payroll.findById(id).populate({
    path: 'employeeId',
    select: 'firstName lastName employeeCode designation departmentId userId',
    populate: { path: 'departmentId', select: 'name code' },
  });

  if (!payroll) {
    throw new ApiError(404, 'Payroll record not found', 'NOT_FOUND');
  }

  if (payroll.status === 'PAID') {
    throw new ApiError(400, 'Paid payroll slips cannot be modified', 'PAYROLL_LOCKED');
  }

  if (payload.bonus !== undefined || payload.otherDeduction !== undefined) {
    if (payroll.status !== 'DRAFT') {
      throw new ApiError(
        400,
        'Salary adjustments can only be edited while payroll is in DRAFT status',
        'INVALID_STATE'
      );
    }
    const baseSnapshot = {
      ...(payroll.salaryStructureSnapshot?.toObject?.() || payroll.salaryStructureSnapshot || {
        basic: payroll.earnings.basic,
        hra: payroll.earnings.hra,
        travelAllowance: payroll.earnings.travelAllowance,
        otherAllowances: payroll.earnings.otherAllowances,
        taxDeduction: payroll.deductions.tax,
        pfDeduction: payroll.deductions.pf,
      }),
      otherDeductions: 0,
    };
    const recomputed = computePayrollBreakdown(baseSnapshot, {
      bonus: payload.bonus !== undefined ? payload.bonus : payroll.earnings.bonus,
      unpaidLeaveDeduction: payroll.deductions.unpaidLeaveDeduction,
      otherDeduction:
        payload.otherDeduction !== undefined ? payload.otherDeduction : payroll.deductions.other,
    });
    payroll.earnings = recomputed.earnings;
    payroll.deductions = recomputed.deductions;
    payroll.totalAllowances = recomputed.totalAllowances;
    payroll.grossPay = recomputed.grossPay;
    payroll.totalDeductions = recomputed.totalDeductions;
    payroll.netPay = recomputed.netPay;
  }

  const prevStatus = payroll.status;
  if (payload.status) {
    payroll.status = payload.status;
    if (payload.status === 'PAID') {
      payroll.paidAt = new Date();
      payroll.paymentReference =
        payload.paymentReference ||
        payroll.paymentReference ||
        `TXN-PC-${payroll.year}${String(payroll.month).padStart(2, '0')}-${payroll._id.toString().slice(-4).toUpperCase()}`;
    }
  } else if (payload.paymentReference !== undefined) {
    payroll.paymentReference = payload.paymentReference;
  }

  await payroll.save();

  if (payroll.employeeId?.userId && payload.status && payload.status !== prevStatus) {
    if (payload.status === 'PROCESSED' || payload.status === 'PAID') {
      await createAndEmitNotification({
        recipientId: payroll.employeeId.userId,
        type: payload.status === 'PAID' ? 'PAYROLL_PAID' : 'PAYROLL_PROCESSED',
        title:
          payload.status === 'PAID'
            ? `Salary Disbursed (${payroll.month}/${payroll.year})`
            : `Payslip Published (${payroll.month}/${payroll.year})`,
        message:
          payload.status === 'PAID'
            ? `Your salary of INR ${payroll.netPay.toLocaleString('en-IN')} has been marked Paid (${payroll.paymentReference}).`
            : `Your salary slip for ${payroll.month}/${payroll.year} is ready to view and download.`,
        relatedEntity: { model: 'Payroll', id: payroll._id },
      });
    }
  }

  return payroll;
}

export async function listSalaryStructures(query = {}) {
  const filter = {};
  if (query.departmentId) filter.departmentId = query.departmentId;
  if (query.search) {
    const regex = new RegExp(query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ firstName: regex }, { lastName: regex }, { employeeCode: regex }];
  }

  const employees = await Employee.find(filter)
    .select('+salaryStructure')
    .populate('departmentId', 'name code')
    .sort({ employeeCode: 1 });

  return employees.map((emp) => {
    const s = emp.salaryStructure?.toObject?.() || emp.salaryStructure || {};
    const calc = computePayrollBreakdown(s);
    return {
      _id: emp._id,
      employeeCode: emp.employeeCode,
      firstName: emp.firstName,
      lastName: emp.lastName,
      designation: emp.designation,
      status: emp.status,
      departmentId: emp.departmentId,
      profileImage: emp.profileImage,
      salaryStructure: {
        basic: s.basic ?? 0,
        hra: s.hra ?? 0,
        travelAllowance: s.travelAllowance ?? 0,
        otherAllowances: s.otherAllowances ?? 0,
        taxDeduction: s.taxDeduction ?? 0,
        pfDeduction: s.pfDeduction ?? 0,
        otherDeductions: s.otherDeductions ?? 0,
      },
      computed: {
        totalAllowances: calc.totalAllowances,
        grossPay: calc.grossPay,
        totalDeductions: calc.totalDeductions,
        netPay: calc.netPay,
      },
    };
  });
}

export async function updateEmployeeSalaryStructure(employeeId, payload) {
  const emp = await Employee.findById(employeeId)
    .select('+salaryStructure')
    .populate('departmentId', 'name code');

  if (!emp) {
    throw new ApiError(404, 'Employee not found', 'NOT_FOUND');
  }

  emp.salaryStructure = {
    basic: Number(payload.basic),
    hra: Number(payload.hra || 0),
    travelAllowance: Number(payload.travelAllowance || 0),
    otherAllowances: Number(payload.otherAllowances || 0),
    taxDeduction: Number(payload.taxDeduction || 0),
    pfDeduction: Number(payload.pfDeduction || 0),
    otherDeductions: Number(payload.otherDeductions || 0),
  };

  await emp.save();
  const calc = computePayrollBreakdown(emp.salaryStructure);

  return {
    _id: emp._id,
    employeeCode: emp.employeeCode,
    firstName: emp.firstName,
    lastName: emp.lastName,
    salaryStructure: emp.salaryStructure,
    computed: calc,
  };
}
