import mongoose from 'mongoose';
import { ATTENDANCE_STATUSES } from '../config/constants.js';

const attendanceSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
    },
    date: {
      type: Date,
      required: true,
    },
    checkIn: {
      type: Date,
      default: null,
    },
    checkOut: {
      type: Date,
      default: null,
    },
    workHours: {
      type: Number,
      min: 0,
      max: 24,
      default: 0,
    },
    status: {
      type: String,
      required: true,
      enum: ATTENDANCE_STATUSES,
      default: 'PRESENT',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    markedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

attendanceSchema.index({ employeeId: 1, date: 1 }, { unique: true });
attendanceSchema.index({ date: -1, status: 1 });

export const Attendance = mongoose.model('Attendance', attendanceSchema);

