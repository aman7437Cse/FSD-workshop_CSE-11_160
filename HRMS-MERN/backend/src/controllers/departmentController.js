import { asyncHandler } from '../middleware/asyncHandler.js';
import * as departmentService from '../services/departmentService.js';
import { sendSuccess } from '../utils/ApiResponse.js';

export const listDepartments = asyncHandler(async (req, res) => {
  const departments = await departmentService.listDepartments(req.query);
  return sendSuccess(res, {
    message: 'Departments retrieved successfully',
    data: departments,
  });
});

export const getDepartmentById = asyncHandler(async (req, res) => {
  const department = await departmentService.getDepartmentById(req.params.id);
  return sendSuccess(res, {
    message: 'Department retrieved successfully',
    data: department,
  });
});

export const createDepartment = asyncHandler(async (req, res) => {
  const department = await departmentService.createDepartment(req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Department created successfully',
    data: department,
  });
});

export const updateDepartment = asyncHandler(async (req, res) => {
  const department = await departmentService.updateDepartment(req.params.id, req.body);
  return sendSuccess(res, {
    message: 'Department updated successfully',
    data: department,
  });
});

export const deleteDepartment = asyncHandler(async (req, res) => {
  const result = await departmentService.deleteOrDeactivateDepartment(req.params.id);
  return sendSuccess(res, {
    message: result.message,
    data: result,
  });
});

