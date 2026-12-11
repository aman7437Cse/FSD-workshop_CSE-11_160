import { z } from 'zod';
import { EMPLOYEE_STATUSES, EMPLOYMENT_TYPES, ROLE_VALUES } from '../config/constants.js';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const addressSchema = z
  .object({
    street: z.string().trim().max(120).optional().default(''),
    city: z.string().trim().max(60).optional().default(''),
    state: z.string().trim().max(60).optional().default(''),
    postalCode: z.string().trim().max(20).optional().default(''),
    country: z.string().trim().max(60).optional().default('India'),
  })
  .optional();

const emergencyContactSchema = z
  .object({
    name: z.string().trim().max(80).optional().default(''),
    relationship: z.string().trim().max(40).optional().default(''),
    phone: z.string().trim().max(25).optional().default(''),
  })
  .optional();

const salaryStructureSchema = z
  .object({
    basic: z.coerce.number().min(0, 'Basic salary cannot be negative'),
    hra: z.coerce.number().min(0).optional().default(0),
    travelAllowance: z.coerce.number().min(0).optional().default(0),
    otherAllowances: z.coerce.number().min(0).optional(),
    allowances: z.coerce.number().min(0).optional(),
    taxDeduction: z.coerce.number().min(0).optional().default(0),
    pfDeduction: z.coerce.number().min(0).optional().default(0),
    otherDeductions: z.coerce.number().min(0).optional().default(0),
  })
  .transform((s) => ({
    basic: s.basic,
    hra: s.hra ?? 0,
    travelAllowance: s.travelAllowance ?? 0,
    otherAllowances: s.otherAllowances ?? s.allowances ?? 0,
    taxDeduction: s.taxDeduction ?? 0,
    pfDeduction: s.pfDeduction ?? 0,
    otherDeductions: s.otherDeductions ?? 0,
  }))
  .optional();

export const createEmployeeSchema = {
  body: z.object({
    email: z.string().trim().email('Valid work email is required'),
    password: z.string().min(8, 'Password must be at least 8 characters').optional(),
    role: z.enum(ROLE_VALUES).optional().default('EMPLOYEE'),
    employeeCode: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^EMP-\d{4,}$/, 'Employee ID must follow EMP-0001 format')
      .optional(),
    firstName: z.string().trim().min(2, 'First name must be at least 2 characters').max(50),
    lastName: z.string().trim().min(1, 'Last name is required').max(50),
    phone: z.string().trim().min(5, 'Phone number is required').max(25),
    profileImage: z.string().trim().max(500).optional().default(''),
    dateOfBirth: z.string().optional().nullable(),
    gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY']).optional().default('PREFER_NOT_TO_SAY'),
    address: addressSchema,
    emergencyContact: emergencyContactSchema,
    departmentId: z.string().regex(objectIdRegex, 'Valid department is required'),
    managerId: z
      .string()
      .regex(objectIdRegex, 'Invalid manager ID')
      .optional()
      .nullable()
      .or(z.literal('')),
    designation: z.string().trim().min(2, 'Designation is required').max(80),
    employmentType: z.enum(EMPLOYMENT_TYPES).optional().default('FULL_TIME'),
    joiningDate: z.string().optional(),
    status: z.enum(EMPLOYEE_STATUSES).optional().default('ACTIVE'),
    salaryStructure: salaryStructureSchema,
  }),
};

export const updateEmployeeSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid employee ID'),
  }),
  body: z.object({
    email: z.string().trim().email('Valid email is required').optional(),
    role: z.enum(ROLE_VALUES).optional(),
    employeeCode: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^EMP-\d{4,}$/, 'Employee ID must follow EMP-0001 format')
      .optional(),
    firstName: z.string().trim().min(2).max(50).optional(),
    lastName: z.string().trim().min(1).max(50).optional(),
    phone: z.string().trim().min(5).max(25).optional(),
    profileImage: z.string().trim().max(500).optional(),
    dateOfBirth: z.string().optional().nullable(),
    gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY']).optional(),
    address: addressSchema,
    emergencyContact: emergencyContactSchema,
    departmentId: z.string().regex(objectIdRegex, 'Valid department is required').optional().nullable(),
    managerId: z
      .string()
      .regex(objectIdRegex, 'Invalid manager ID')
      .optional()
      .nullable()
      .or(z.literal('')),
    designation: z.string().trim().min(2).max(80).optional(),
    employmentType: z.enum(EMPLOYMENT_TYPES).optional(),
    joiningDate: z.string().optional(),
    status: z.enum(EMPLOYEE_STATUSES).optional(),
    salaryStructure: salaryStructureSchema,
  }),
};

export const updateMyProfileSchema = {
  body: z.object({
    firstName: z.string().trim().min(2, 'First name must be at least 2 characters').max(50).optional(),
    lastName: z.string().trim().min(1, 'Last name is required').max(50).optional(),
    phone: z.string().trim().min(5, 'Phone must be at least 5 characters').max(25).optional(),
    profileImage: z
      .string()
      .trim()
      .max(500)
      .refine((v) => !v || /^https?:\/\//i.test(v), 'Profile image must be a valid HTTP/HTTPS URL')
      .optional(),
    address: addressSchema,
    emergencyContact: emergencyContactSchema,
  }),
};

export const employeeIdParamSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid employee ID'),
  }),
};

