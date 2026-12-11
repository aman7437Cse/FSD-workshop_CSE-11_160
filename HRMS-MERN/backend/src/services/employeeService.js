import crypto from 'crypto';
import { ROLES } from '../config/constants.js';
import { Attendance } from '../models/Attendance.js';
import { Department } from '../models/Department.js';
import { Employee } from '../models/Employee.js';
import { Leave } from '../models/Leave.js';
import { Payroll } from '../models/Payroll.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';

export async function listEmployees(query, requesterUser, requesterEmployee) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
  const search = (query.search || '').trim();
  const sortBy = query.sortBy || 'employeeCode';
  const sortOrder = query.sortOrder === 'desc' ? -1 : 1;

  const filter = {};

  if (requesterUser.role === ROLES.MANAGER) {
    if (!requesterEmployee) {
      throw new ApiError(403, 'Manager profile not linked', 'FORBIDDEN');
    }
    filter.managerId = requesterEmployee._id;
  }

  if (query.departmentId) {
    filter.departmentId = query.departmentId;
  }
  if (query.status) {
    filter.status = query.status;
  }
  if (query.employmentType) {
    filter.employmentType = query.employmentType;
  }

  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const matchingUsers = await User.find({ email: regex }).distinct('_id');
    filter.$or = [
      { firstName: regex },
      { lastName: regex },
      { employeeCode: regex },
      { designation: regex },
      { userId: { $in: matchingUsers } },
    ];
  }

  const sortFieldMap = {
    fullName: { firstName: sortOrder, lastName: sortOrder },
    employeeCode: { employeeCode: sortOrder },
    designation: { designation: sortOrder },
    joiningDate: { joiningDate: sortOrder },
    status: { status: sortOrder },
    createdAt: { createdAt: sortOrder },
  };
  const sortSpec = sortFieldMap[sortBy] || { employeeCode: 1 };

  const [items, total] = await Promise.all([
    Employee.find(filter)
      .populate('userId', 'email role isActive')
      .populate('departmentId', 'name code isActive')
      .populate('managerId', 'firstName lastName employeeCode designation')
      .sort(sortSpec)
      .skip((page - 1) * limit)
      .limit(limit),
    Employee.countDocuments(filter),
  ]);

  return {
    items,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function createEmployee(payload) {
  const normalizedEmail = payload.email.toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new ApiError(409, 'An employee or user with this email already exists', 'DUPLICATE_EMAIL');
  }

  const dept = await Department.findById(payload.departmentId);
  if (!dept) {
    throw new ApiError(404, 'Selected department does not exist', 'DEPARTMENT_NOT_FOUND');
  }

  const managerId = payload.managerId || null;
  if (managerId) {
    const manager = await Employee.findById(managerId);
    if (!manager) {
      throw new ApiError(404, 'Selected manager does not exist', 'MANAGER_NOT_FOUND');
    }
  }

  let employeeCode = payload.employeeCode;
  if (employeeCode) {
    if (await Employee.exists({ employeeCode })) {
      throw new ApiError(409, `Employee ID ${employeeCode} is already in use`, 'DUPLICATE_CODE');
    }
  } else {
    const count = await Employee.countDocuments();
    let seq = count + 1;
    employeeCode = `EMP-${String(seq).padStart(4, '0')}`;
    while (await Employee.exists({ employeeCode })) {
      seq += 1;
      employeeCode = `EMP-${String(seq).padStart(4, '0')}`;
    }
  }

  const rawPassword = payload.password || crypto.randomBytes(12).toString('hex');
  const passwordHash = await User.hashPassword(rawPassword);

  const isActive = payload.status !== 'TERMINATED' && payload.status !== 'RESIGNED';
  const createdUser = await User.create({
    email: normalizedEmail,
    passwordHash,
    role: payload.role || 'EMPLOYEE',
    isActive,
  });

  try {
    const createdEmployee = await Employee.create({
      userId: createdUser._id,
      employeeCode,
      firstName: payload.firstName,
      lastName: payload.lastName,
      phone: payload.phone,
      profileImage: payload.profileImage || '',
      dateOfBirth: payload.dateOfBirth ? new Date(payload.dateOfBirth) : null,
      gender: payload.gender || 'PREFER_NOT_TO_SAY',
      address: payload.address || {},
      emergencyContact: payload.emergencyContact || {},
      departmentId: dept._id,
      managerId,
      designation: payload.designation,
      employmentType: payload.employmentType || 'FULL_TIME',
      joiningDate: payload.joiningDate ? new Date(payload.joiningDate) : new Date(),
      status: payload.status || 'ACTIVE',
      salaryStructure: payload.salaryStructure || undefined,
    });

    await createdEmployee.populate([
      { path: 'userId', select: 'email role isActive' },
      { path: 'departmentId', select: 'name code isActive' },
      { path: 'managerId', select: 'firstName lastName employeeCode designation' },
    ]);

    return createdEmployee;
  } catch (err) {
    await User.findByIdAndDelete(createdUser._id);
    throw err;
  }
}

export async function getEmployeeById(id, requesterUser, requesterEmployee) {
  const isAdmin = requesterUser.role === ROLES.ADMIN;
  const isSelf = requesterEmployee && requesterEmployee._id.toString() === id;

  const query = Employee.findById(id)
    .populate('userId', 'email role isActive')
    .populate('departmentId', 'name code isActive')
    .populate('managerId', 'firstName lastName employeeCode designation');

  if (isAdmin || isSelf) {
    query.select('+salaryStructure +bankDetails');
  }

  const employee = await query;
  if (!employee) {
    throw new ApiError(404, 'Employee not found', 'NOT_FOUND');
  }
  return employee;
}

export async function updateEmployee(id, payload) {
  const employee = await Employee.findById(id).select('+salaryStructure +bankDetails');
  if (!employee) {
    throw new ApiError(404, 'Employee not found', 'NOT_FOUND');
  }

  if (payload.managerId && payload.managerId === id) {
    throw new ApiError(400, 'An employee cannot be their own manager', 'INVALID_MANAGER');
  }

  if (payload.departmentId) {
    const dept = await Department.findById(payload.departmentId);
    if (!dept) {
      throw new ApiError(404, 'Selected department not found', 'DEPARTMENT_NOT_FOUND');
    }
  }

  if (payload.managerId) {
    const mgr = await Employee.findById(payload.managerId);
    if (!mgr) {
      throw new ApiError(404, 'Selected manager not found', 'MANAGER_NOT_FOUND');
    }
  }

  const user = await User.findById(employee.userId);
  if (user) {
    if (payload.email && payload.email.toLowerCase() !== user.email) {
      const emailTaken = await User.exists({
        email: payload.email.toLowerCase(),
        _id: { $ne: user._id },
      });
      if (emailTaken) {
        throw new ApiError(409, 'Email is already in use by another user', 'DUPLICATE_EMAIL');
      }
      user.email = payload.email.toLowerCase();
    }
    if (payload.role) {
      user.role = payload.role;
    }
    if (payload.status) {
      user.isActive = payload.status !== 'TERMINATED' && payload.status !== 'RESIGNED';
    }
    await user.save();
  }

  const scalarFields = [
    'employeeCode',
    'firstName',
    'lastName',
    'phone',
    'profileImage',
    'gender',
    'designation',
    'employmentType',
    'status',
  ];
  scalarFields.forEach((field) => {
    if (payload[field] !== undefined) {
      employee[field] = payload[field];
    }
  });

  if (payload.dateOfBirth !== undefined) {
    employee.dateOfBirth = payload.dateOfBirth ? new Date(payload.dateOfBirth) : null;
  }
  if (payload.joiningDate !== undefined) {
    employee.joiningDate = new Date(payload.joiningDate);
  }
  if (payload.departmentId !== undefined) {
    employee.departmentId = payload.departmentId || null;
  }
  if (payload.managerId !== undefined) {
    employee.managerId = payload.managerId || null;
  }
  if (payload.address) {
    employee.address = { ...employee.address?.toObject?.(), ...payload.address };
  }
  if (payload.emergencyContact) {
    employee.emergencyContact = {
      ...employee.emergencyContact?.toObject?.(),
      ...payload.emergencyContact,
    };
  }
  if (payload.salaryStructure) {
    employee.salaryStructure = {
      ...employee.salaryStructure?.toObject?.(),
      ...payload.salaryStructure,
    };
  }

  await employee.save();

  await employee.populate([
    { path: 'userId', select: 'email role isActive' },
    { path: 'departmentId', select: 'name code isActive' },
    { path: 'managerId', select: 'firstName lastName employeeCode designation' },
  ]);

  return employee;
}

export async function updateMyProfile(employee, payload) {
  if (!employee) {
    throw new ApiError(404, 'Employee profile not found', 'NOT_FOUND');
  }
  const emp = await Employee.findById(employee._id);
  if (!emp) {
    throw new ApiError(404, 'Employee profile not found', 'NOT_FOUND');
  }

  if (payload.firstName) emp.firstName = payload.firstName.trim();
  if (payload.lastName) emp.lastName = payload.lastName.trim();
  if (payload.phone !== undefined) emp.phone = payload.phone.trim();
  if (payload.profileImage !== undefined) emp.profileImage = payload.profileImage.trim();
  if (payload.address) {
    emp.address = { ...emp.address?.toObject?.(), ...payload.address };
  }
  if (payload.emergencyContact) {
    emp.emergencyContact = {
      ...emp.emergencyContact?.toObject?.(),
      ...payload.emergencyContact,
    };
  }

  await emp.save();
  await emp.populate([
    { path: 'userId', select: 'email role isActive' },
    { path: 'departmentId', select: 'name code' },
    { path: 'managerId', select: 'firstName lastName employeeCode' },
  ]);
  return emp;
}

export async function deleteOrDeactivateEmployee(id, requesterEmployee, { mode } = {}) {
  const employee = await Employee.findById(id);
  if (!employee) {
    throw new ApiError(404, 'Employee not found', 'NOT_FOUND');
  }

  if (requesterEmployee && requesterEmployee._id.toString() === id) {
    throw new ApiError(400, 'You cannot delete or deactivate your own active account', 'SELF_ACTION_DENIED');
  }

  const [hasAttendance, hasLeaves, hasPayroll, hasDirectReports] = await Promise.all([
    Attendance.exists({ employeeId: id }),
    Leave.exists({ employeeId: id }),
    Payroll.exists({ employeeId: id }),
    Employee.exists({ managerId: id }),
  ]);

  const hasDependencies = Boolean(hasAttendance || hasLeaves || hasPayroll || hasDirectReports);

  if (mode === 'deactivate' || hasDependencies) {
    employee.status = 'TERMINATED';
    await employee.save();

    await User.findByIdAndUpdate(employee.userId, { isActive: false });
    await Department.updateMany({ headId: employee._id }, { $set: { headId: null } });

    return {
      mode: 'DEACTIVATED',
      message: hasDependencies
        ? 'Employee has historical records or direct reports and was safely deactivated.'
        : 'Employee deactivated successfully.',
      employee,
    };
  }

  await Department.updateMany({ headId: employee._id }, { $set: { headId: null } });
  await Employee.findByIdAndDelete(id);
  await User.findByIdAndDelete(employee.userId);

  return {
    mode: 'DELETED',
    message: 'Employee record deleted permanently.',
    id,
  };
}

