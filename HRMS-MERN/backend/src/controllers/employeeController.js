import { asyncHandler } from '../middleware/asyncHandler.js';
import { Employee } from '../models/Employee.js';
import * as employeeService from '../services/employeeService.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';

export const listEmployees = asyncHandler(async (req, res) => {
  const { items, meta } = await employeeService.listEmployees(
    req.query,
    req.user,
    req.employee
  );

  return sendSuccess(res, {
    message: 'Employees retrieved successfully',
    data: items,
    meta,
  });
});

export const createEmployee = asyncHandler(async (req, res) => {
  const employee = await employeeService.createEmployee(req.body);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Employee created successfully',
    data: employee,
  });
});

export const getMyEmployeeProfile = asyncHandler(async (req, res) => {
  if (!req.employee) {
    throw new ApiError(404, 'Employee profile not found', 'NOT_FOUND');
  }
  const profile = await employeeService.getEmployeeById(
    req.employee._id.toString(),
    req.user,
    req.employee
  );
  return sendSuccess(res, {
    message: 'Own profile retrieved successfully',
    data: profile,
  });
});

export const updateMyEmployeeProfile = asyncHandler(async (req, res) => {
  const profile = await employeeService.updateMyProfile(req.employee, req.body);
  return sendSuccess(res, {
    message: 'Profile updated successfully',
    data: profile,
  });
});

export const getEmployeeById = asyncHandler(async (req, res) => {
  const employee = await employeeService.getEmployeeById(
    req.params.id,
    req.user,
    req.employee
  );
  return sendSuccess(res, {
    message: 'Employee retrieved successfully',
    data: employee,
  });
});

export const updateEmployee = asyncHandler(async (req, res) => {
  const employee = await employeeService.updateEmployee(req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Employee updated successfully',
    data: employee,
  });
});

export const deleteEmployee = asyncHandler(async (req, res) => {
  const result = await employeeService.deleteOrDeactivateEmployee(
    req.params.id,
    req.employee,
    { mode: req.query.mode }
  );
  return sendSuccess(res, {
    message: result.message,
    data: result,
  });
});

export const getAdminOverview = asyncHandler(async (_req, res) => {
  const totalEmployees = await Employee.countDocuments();
  return sendSuccess(res, {
    message: 'Admin overview retrieved',
    data: { totalEmployees },
  });
});
