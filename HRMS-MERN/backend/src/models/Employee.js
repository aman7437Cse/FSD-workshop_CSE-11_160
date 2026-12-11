import mongoose from 'mongoose';
import { EMPLOYEE_STATUSES, EMPLOYMENT_TYPES } from '../config/constants.js';

const employeeSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    employeeCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      match: [/^EMP-\d{4,}$/, 'Employee code must follow EMP-0001 format'],
    },
    firstName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 50,
    },
    lastName: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 50,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    profileImage: {
      type: String,
      trim: true,
      default: '',
    },
    dateOfBirth: {
      type: Date,
      default: null,
    },
    gender: {
      type: String,
      enum: ['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY'],
      default: 'PREFER_NOT_TO_SAY',
    },
    address: {
      street: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, default: '' },
      state: { type: String, trim: true, default: '' },
      postalCode: { type: String, trim: true, default: '' },
      country: { type: String, trim: true, default: 'India' },
    },
    emergencyContact: {
      name: { type: String, trim: true, default: '' },
      relationship: { type: String, trim: true, default: '' },
      phone: { type: String, trim: true, default: '' },
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
    },
    managerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      default: null,
    },
    designation: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
      default: 'Associate',
    },
    employmentType: {
      type: String,
      required: true,
      enum: EMPLOYMENT_TYPES,
      default: 'FULL_TIME',
    },
    joiningDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    status: {
      type: String,
      required: true,
      enum: EMPLOYEE_STATUSES,
      default: 'ACTIVE',
    },
    leaveBalances: {
      casual: { type: Number, min: 0, default: 7 },
      sick: { type: Number, min: 0, default: 10 },
      earned: { type: Number, min: 0, default: 15 },
    },
    salaryStructure: {
      type: {
        basic: { type: Number, min: 0, default: 50000 },
        hra: { type: Number, min: 0, default: 20000 },
        travelAllowance: { type: Number, min: 0, default: 3000 },
        otherAllowances: { type: Number, min: 0, default: 7000 },
        taxDeduction: { type: Number, min: 0, default: 8000 },
        pfDeduction: { type: Number, min: 0, default: 3000 },
        otherDeductions: { type: Number, min: 0, default: 0 },
      },
      select: false,
      default: () => ({
        basic: 50000,
        hra: 20000,
        travelAllowance: 3000,
        otherAllowances: 7000,
        taxDeduction: 8000,
        pfDeduction: 3000,
        otherDeductions: 0,
      }),
    },
    bankDetails: {
      type: {
        bankName: { type: String, trim: true, default: '' },
        accountNumberMasked: { type: String, trim: true, default: '' },
        ifscOrRouting: { type: String, trim: true, uppercase: true, default: '' },
      },
      select: false,
      default: () => ({ bankName: '', accountNumberMasked: '', ifscOrRouting: '' }),
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

employeeSchema.virtual('fullName').get(function getFullName() {
  return `${this.firstName} ${this.lastName}`.trim();
});

employeeSchema.pre('save', async function validateManagerNotSelf() {
  if (this.managerId && this._id && this.managerId.equals(this._id)) {
    throw new Error('Employee cannot report to themselves');
  }
});

employeeSchema.index({ departmentId: 1, status: 1 });
employeeSchema.index({ managerId: 1, status: 1 });

export const Employee = mongoose.model('Employee', employeeSchema);

