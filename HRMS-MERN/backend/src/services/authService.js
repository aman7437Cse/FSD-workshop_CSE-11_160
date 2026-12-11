import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Department } from '../models/Department.js';
import { Employee } from '../models/Employee.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';

export function signAuthToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role, tv: user.tokenVersion ?? 0 },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );
}

export function getAuthCookieOptions() {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  };
}

export async function loginUser({ email, password }) {
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');

  if (!user) {
    throw new ApiError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw new ApiError(401, 'Your account has been deactivated. Contact HR.', 'ACCOUNT_INACTIVE');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const employee = await Employee.findOne({ userId: user._id }).populate('departmentId', 'name code');
  const token = signAuthToken(user);

  return {
    token,
    user: user.toJSON(),
    employee,
  };
}

export async function registerUserByAdmin(payload) {
  const normalizedEmail = payload.email.toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new ApiError(409, 'An account with this email already exists', 'DUPLICATE_EMAIL');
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

  let employeeCode = payload.employeeCode;
  if (!employeeCode) {
    const count = await Employee.countDocuments();
    employeeCode = `EMP-${String(count + 1).padStart(4, '0')}`;
    while (await Employee.exists({ employeeCode })) {
      const next = Number(employeeCode.split('-')[1]) + 1;
      employeeCode = `EMP-${String(next).padStart(4, '0')}`;
    }
  }

  const passwordHash = await User.hashPassword(payload.password);
  const createdUser = await User.create({
    email: normalizedEmail,
    passwordHash,
    role: payload.role,
    isActive: true,
  });

  try {
    const createdEmployee = await Employee.create({
      userId: createdUser._id,
      employeeCode,
      firstName: payload.firstName,
      lastName: payload.lastName,
      phone: payload.phone || '',
      departmentId: payload.departmentId || null,
      managerId: payload.managerId || null,
      designation: payload.designation || (payload.role === 'MANAGER' ? 'Team Manager' : 'Associate'),
    });

    await createdEmployee.populate('departmentId', 'name code');
    return {
      user: createdUser.toJSON(),
      employee: createdEmployee,
    };
  } catch (err) {
    await User.findByIdAndDelete(createdUser._id);
    throw err;
  }
}

export async function getCurrentProfile(user, employee) {
  let hasDirectReports = false;
  if (employee) {
    hasDirectReports = Boolean(await Employee.exists({ managerId: employee._id }));
  }
  return {
    user: user.toJSON(),
    employee,
    hasDirectReports,
  };
}

export async function requestPasswordReset({ email }) {
  const user = await User.findOne({ email: email.toLowerCase(), isActive: true });

  if (!user) {
    return { sent: true };
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

  user.resetPasswordTokenHash = tokenHash;
  user.resetPasswordExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
  await user.save();

  const result = { sent: true };
  if (env.NODE_ENV !== 'production') {
    result.devResetToken = rawToken;
  }
  return result;
}

export async function resetPasswordWithToken({ token, newPassword }) {
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

  const user = await User.findOne({
    resetPasswordTokenHash: tokenHash,
    resetPasswordExpiresAt: { $gt: new Date() },
    isActive: true,
  }).select('+passwordHash +resetPasswordTokenHash +resetPasswordExpiresAt');

  if (!user) {
    throw new ApiError(400, 'Reset token is invalid or has expired', 'INVALID_RESET_TOKEN');
  }

  user.passwordHash = await User.hashPassword(newPassword);
  user.passwordChangedAt = new Date();
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  user.resetPasswordTokenHash = null;
  user.resetPasswordExpiresAt = null;
  await user.save();

  return { reset: true };
}

export async function changeCurrentPassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw new ApiError(404, 'User not found', 'NOT_FOUND');
  }

  const matches = await user.comparePassword(currentPassword);
  if (!matches) {
    throw new ApiError(400, 'Current password is incorrect', 'INVALID_PASSWORD');
  }

  user.passwordHash = await User.hashPassword(newPassword);
  user.passwordChangedAt = new Date();
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  await user.save();

  return { updated: true };
}

