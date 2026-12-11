import mongoose from 'mongoose';
import { PAYROLL_STATUSES } from '../config/constants.js';

const payrollSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
    },
    month: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },
    year: {
      type: Number,
      required: true,
      min: 2020,
      max: 2100,
    },
    payPeriodStart: { type: Date, required: true },
    payPeriodEnd: { type: Date, required: true },
    workingDays: { type: Number, required: true, min: 1, max: 31 },
    presentDays: { type: Number, required: true, min: 0 },
    paidLeaveDays: { type: Number, required: true, min: 0, default: 0 },
    unpaidLeaveDays: { type: Number, required: true, min: 0, default: 0 },
    earnings: {
      basic: { type: Number, required: true, min: 0 },
      hra: { type: Number, min: 0, default: 0 },
      travelAllowance: { type: Number, min: 0, default: 0 },
      otherAllowances: { type: Number, min: 0, default: 0 },
      bonus: { type: Number, min: 0, default: 0 },
    },
    deductions: {
      tax: { type: Number, min: 0, default: 0 },
      pf: { type: Number, min: 0, default: 0 },
      unpaidLeaveDeduction: { type: Number, min: 0, default: 0 },
      other: { type: Number, min: 0, default: 0 },
    },
    salaryStructureSnapshot: {
      basic: { type: Number, default: 0 },
      hra: { type: Number, default: 0 },
      travelAllowance: { type: Number, default: 0 },
      otherAllowances: { type: Number, default: 0 },
      taxDeduction: { type: Number, default: 0 },
      pfDeduction: { type: Number, default: 0 },
      otherDeductions: { type: Number, default: 0 },
    },
    totalAllowances: { type: Number, required: true, min: 0 },
    grossPay: { type: Number, required: true, min: 0 },
    totalDeductions: { type: Number, required: true, min: 0 },
    netPay: { type: Number, required: true, min: 0 },
    isIllustrativeCalculation: { type: Boolean, default: true },
    calculationDisclaimer: {
      type: String,
      default:
        'Illustrative payroll calculation using configured employee salary components. Statutory tax/PF filings must follow applicable law.',
    },
    status: {
      type: String,
      required: true,
      enum: PAYROLL_STATUSES,
      default: 'DRAFT',
    },
    paidAt: { type: Date, default: null },
    paymentReference: { type: String, trim: true, default: '' },
    generatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

payrollSchema.index({ employeeId: 1, month: 1, year: 1 }, { unique: true });
payrollSchema.index({ year: -1, month: -1, status: 1 });

export const Payroll = mongoose.model('Payroll', payrollSchema);
