import mongoose from 'mongoose';

const leavePolicySchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'DEFAULT',
      unique: true,
    },
    defaultBalances: {
      casual: { type: Number, min: 0, max: 60, default: 7 },
      sick: { type: Number, min: 0, max: 60, default: 10 },
      earned: { type: Number, min: 0, max: 90, default: 15 },
    },
    allowPastDates: {
      type: Boolean,
      default: false,
    },
    maxPastDaysAllowed: {
      type: Number,
      min: 0,
      max: 30,
      default: 0,
    },
    excludeWeekends: {
      type: Boolean,
      default: true,
    },
    maxConsecutiveDays: {
      type: Number,
      min: 1,
      max: 90,
      default: 30,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

export const LeavePolicy = mongoose.model('LeavePolicy', leavePolicySchema);

