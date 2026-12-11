import { z } from 'zod';
import { LEAVE_TYPES } from '../config/constants.js';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const applyLeaveSchema = {
  body: z.object({
    leaveType: z.enum(LEAVE_TYPES),
    startDate: z.string().regex(isoDateRegex, 'Start date must be YYYY-MM-DD'),
    endDate: z.string().regex(isoDateRegex, 'End date must be YYYY-MM-DD'),
    reason: z
      .string()
      .trim()
      .min(5, 'Reason must be at least 5 characters')
      .max(500, 'Reason cannot exceed 500 characters'),
  }),
};

export const updateLeaveStatusSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid leave request ID'),
  }),
  body: z.object({
    status: z.enum(['APPROVED', 'REJECTED']),
    reviewComment: z.string().trim().max(400).optional().default(''),
  }),
};

export const leaveIdParamSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid leave request ID'),
  }),
};

export const updateLeavePolicySchema = {
  body: z.object({
    defaultBalances: z
      .object({
        casual: z.coerce.number().min(0).max(60),
        sick: z.coerce.number().min(0).max(60),
        earned: z.coerce.number().min(0).max(90),
      })
      .optional(),
    allowPastDates: z.boolean().optional(),
    maxPastDaysAllowed: z.coerce.number().min(0).max(30).optional(),
    excludeWeekends: z.boolean().optional(),
    maxConsecutiveDays: z.coerce.number().min(1).max(90).optional(),
  }),
};

export const updateEmployeeBalancesSchema = {
  params: z.object({
    employeeId: z.string().regex(objectIdRegex, 'Invalid employee ID'),
  }),
  body: z.object({
    casual: z.coerce.number().min(0).max(90),
    sick: z.coerce.number().min(0).max(90),
    earned: z.coerce.number().min(0).max(120),
  }),
};

