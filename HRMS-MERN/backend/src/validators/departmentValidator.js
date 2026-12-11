import { z } from 'zod';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const createDepartmentSchema = {
  body: z.object({
    name: z.string().trim().min(2, 'Department name must be at least 2 characters').max(80),
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9-]{2,15}$/, 'Code must be 2–15 uppercase alphanumeric characters')
      .optional(),
    description: z.string().trim().max(500).optional().default(''),
    headId: z
      .string()
      .regex(objectIdRegex, 'Invalid department manager ID')
      .optional()
      .nullable()
      .or(z.literal('')),
    isActive: z.boolean().optional().default(true),
  }),
};

export const updateDepartmentSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid department ID'),
  }),
  body: z.object({
    name: z.string().trim().min(2).max(80).optional(),
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9-]{2,15}$/, 'Code must be 2–15 uppercase alphanumeric characters')
      .optional(),
    description: z.string().trim().max(500).optional(),
    headId: z
      .string()
      .regex(objectIdRegex, 'Invalid department manager ID')
      .optional()
      .nullable()
      .or(z.literal('')),
    isActive: z.boolean().optional(),
  }),
};

export const departmentIdParamSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid department ID'),
  }),
};

