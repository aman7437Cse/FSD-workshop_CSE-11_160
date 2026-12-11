import { ROLES } from '../config/constants.js';
import { Employee } from '../models/Employee.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from './asyncHandler.js';

export function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required', 'UNAUTHORIZED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ApiError(
          403,
          'You do not have permission to perform this action',
          'FORBIDDEN'
        )
      );
    }
    return next();
  };
}

/**
 * Enforces record-level isolation for employee endpoints:
 * - ADMIN: full access to any employee
 * - MANAGER: access only to self or direct reports (managerId === req.employee._id)
 * - EMPLOYEE: access strictly to own employee record only
 */
export const ensureEmployeeAccess = asyncHandler(async (req, _res, next) => {
  if (!req.user) {
    throw new ApiError(401, 'Authentication required', 'UNAUTHORIZED');
  }

  const targetId = req.params.id;
  if (req.user.role === ROLES.ADMIN) {
    return next();
  }

  if (!req.employee) {
    throw new ApiError(403, 'Employee profile not linked to account', 'FORBIDDEN');
  }

  if (req.employee._id.toString() === targetId) {
    return next();
  }

  if (req.user.role === ROLES.MANAGER) {
    const target = await Employee.findById(targetId).select('managerId');
    if (!target) {
      throw new ApiError(404, 'Employee not found', 'NOT_FOUND');
    }
    if (target.managerId && target.managerId.toString() === req.employee._id.toString()) {
      return next();
    }
  }

  throw new ApiError(
    403,
    'Access denied: you are not authorized to access this employee record',
    'FORBIDDEN'
  );
});

