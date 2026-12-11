import { z } from 'zod';
import { ROLE_VALUES } from '../config/constants.js';

export const loginSchema = {
  body: z.object({
    email: z.string().trim().email('Please enter a valid email address'),
    password: z.string().min(1, 'Password is required'),
  }),
};

export const registerSchema = {
  body: z.object({
    email: z.string().trim().email('Please enter a valid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128, 'Password is too long'),
    role: z.enum(ROLE_VALUES).default('EMPLOYEE'),
    firstName: z.string().trim().min(2, 'First name must be at least 2 characters'),
    lastName: z.string().trim().min(1, 'Last name is required'),
    designation: z.string().trim().min(2).max(80).optional(),
    departmentId: z.string().optional().nullable(),
    managerId: z.string().optional().nullable(),
    phone: z.string().trim().optional(),
    employeeCode: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^EMP-\d{4,}$/, 'Employee code must follow EMP-0001 format')
      .optional(),
  }),
};

export const forgotPasswordSchema = {
  body: z.object({
    email: z.string().trim().email('Please enter a valid email address'),
  }),
};

export const resetPasswordSchema = {
  body: z.object({
    token: z.string().trim().min(10, 'Valid reset token is required'),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .max(128, 'Password is too long'),
  }),
};

export const changePasswordSchema = {
  body: z.object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .max(128, 'Password is too long'),
  }),
};

