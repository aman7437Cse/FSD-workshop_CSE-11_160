import { z } from 'zod';
import { PAYROLL_STATUSES } from '../config/constants.js';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const generatePayrollSchema = {
  body: z.object({
    month: z.coerce.number().int().min(1, 'Month must be 1–12').max(12),
    year: z.coerce.number().int().min(2020).max(2100),
    employeeIds: z.array(z.string().regex(objectIdRegex)).optional().default([]),
    autoPublish: z.boolean().optional().default(false),
  }),
};

export const updatePayrollSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid payroll record ID'),
  }),
  body: z.object({
    bonus: z.coerce.number().min(0, 'Bonus cannot be negative').optional(),
    otherDeduction: z.coerce.number().min(0, 'Deduction cannot be negative').optional(),
    status: z.enum(PAYROLL_STATUSES).optional(),
    paymentReference: z.string().trim().max(80).optional(),
  }),
};

export const salaryStructureUpdateSchema = {
  params: z.object({
    employeeId: z.string().regex(objectIdRegex, 'Invalid employee ID'),
  }),
  body: z.object({
    basic: z.coerce.number().min(0, 'Basic salary cannot be negative'),
    hra: z.coerce.number().min(0).optional().default(0),
    travelAllowance: z.coerce.number().min(0).optional().default(0),
    otherAllowances: z.coerce.number().min(0).optional().default(0),
    taxDeduction: z.coerce.number().min(0).optional().default(0),
    pfDeduction: z.coerce.number().min(0).optional().default(0),
    otherDeductions: z.coerce.number().min(0).optional().default(0),
  }),
};

export const payrollIdParamSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid payroll record ID'),
  }),
};

