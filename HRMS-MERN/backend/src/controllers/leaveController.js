import { asyncHandler } from '../middleware/asyncHandler.js';
import * as leaveService from '../services/leaveService.js';
import { sendSuccess } from '../utils/ApiResponse.js';

export const applyLeave = asyncHandler(async (req, res) => {
  const leave = await leaveService.applyLeave(req.employee, req.user, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Leave application submitted successfully',
    data: leave,
  });
});

export const getMyLeaves = asyncHandler(async (req, res) => {
  const data = await leaveService.getMyLeaves(req.employee, req.query);
  return sendSuccess(res, {
    message: 'Personal leave requests retrieved',
    data,
  });
});

export const listLeaves = asyncHandler(async (req, res) => {
  const result = await leaveService.listLeaves(req.query, req.user, req.employee);
  return sendSuccess(res, {
    message: 'Leave applications retrieved',
    data: {
      items: result.items,
      pendingCount: result.pendingCount,
      departmentStats: result.departmentStats,
    },
    meta: result.meta,
  });
});

export const getLeaveById = asyncHandler(async (req, res) => {
  const leave = await leaveService.getLeaveById(req.params.id, req.user, req.employee);
  return sendSuccess(res, {
    message: 'Leave request details retrieved',
    data: leave,
  });
});

export const updateLeaveStatus = asyncHandler(async (req, res) => {
  const leave = await leaveService.updateLeaveStatus(
    req.params.id,
    req.body,
    req.user,
    req.employee
  );
  return sendSuccess(res, {
    message: `Leave request ${req.body.status.toLowerCase()}`,
    data: leave,
  });
});

export const cancelLeave = asyncHandler(async (req, res) => {
  const leave = await leaveService.cancelLeave(req.params.id, req.user, req.employee);
  return sendSuccess(res, {
    message: 'Leave request cancelled',
    data: leave,
  });
});

export const getLeaveCalendar = asyncHandler(async (req, res) => {
  const data = await leaveService.getLeaveCalendar(req.query, req.user, req.employee);
  return sendSuccess(res, {
    message: 'Leave calendar retrieved',
    data,
  });
});

export const getLeavePolicy = asyncHandler(async (_req, res) => {
  const policy = await leaveService.getOrCreatePolicy();
  return sendSuccess(res, {
    message: 'Leave policy retrieved',
    data: policy,
  });
});

export const updateLeavePolicy = asyncHandler(async (req, res) => {
  const policy = await leaveService.updatePolicy(req.body, req.user);
  return sendSuccess(res, {
    message: 'Leave policy updated successfully',
    data: policy,
  });
});

export const updateEmployeeBalances = asyncHandler(async (req, res) => {
  const emp = await leaveService.updateEmployeeLeaveBalances(req.params.employeeId, req.body);
  return sendSuccess(res, {
    message: 'Employee leave balances updated',
    data: emp,
  });
});

