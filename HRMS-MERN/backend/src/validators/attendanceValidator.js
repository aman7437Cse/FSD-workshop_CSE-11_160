import { z } from 'zod';
import { ATTENDANCE_STATUSES } from '../config/constants.js';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const checkInSchema = {
  body: z.object({
    notes: z.string().trim().max(300).optional().default(''),
    timestamp: z.string().datetime({ offset: true }).optional(),
  }),
};

export const checkOutSchema = {
  body: z.object({
    notes: z.string().trim().max(300).optional(),
    timestamp: z.string().datetime({ offset: true }).optional(),
  }),
};

export const manualAttendanceSchema = {
  body: z.object({
    employeeId: z.string().regex(objectIdRegex, 'Valid employee ID is required'),
    date: z.string().regex(isoDateRegex, 'Date must be YYYY-MM-DD'),
    status: z.enum(ATTENDANCE_STATUSES),
    checkIn: z.string().datetime({ offset: true }).optional().nullable(),
    checkOut: z.string().datetime({ offset: true }).optional().nullable(),
    notes: z.string().trim().max(300).optional().default(''),
  }),
};

export const attendanceIdParamSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid attendance record ID'),
  }),
};
