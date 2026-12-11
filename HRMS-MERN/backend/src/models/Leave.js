import mongoose from 'mongoose';
import { LEAVE_STATUSES, LEAVE_TYPES } from '../config/constants.js';

const historyEntrySchema = new mongoose.Schema(
  {
    status: { type: String, required: true, enum: LEAVE_STATUSES },
    actionBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', default: null },
    actionByName: { type: String, default: 'System' },
    role: { type: String, default: 'EMPLOYEE' },
    comment: { type: String, trim: true, default: '' },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const leaveSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
    },
    leaveType: {
      type: String,
      required: true,
      enum: LEAVE_TYPES,
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    totalDays: {
      type: Number,
      required: true,
      min: 0.5,
      max: 365,
    },
    reason: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 500,
    },
    status: {
      type: String,
      required: true,
      enum: LEAVE_STATUSES,
      default: 'PENDING',
    },
    balanceDeducted: {
      type: Boolean,
      default: false,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    reviewComment: {
      type: String,
      trim: true,
      maxlength: 400,
      default: '',
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    history: {
      type: [historyEntrySchema],
      default: [],
    },
  },
  { timestamps: true }
);

leaveSchema.index({ employeeId: 1, status: 1, startDate: -1 });
leaveSchema.index({ status: 1, createdAt: -1 });
leaveSchema.index({ startDate: 1, endDate: 1 });

export const Leave = mongoose.model('Leave', leaveSchema);
