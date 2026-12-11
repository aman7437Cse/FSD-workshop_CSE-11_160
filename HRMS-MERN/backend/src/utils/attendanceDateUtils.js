import { ATTENDANCE_RULES } from '../config/constants.js';

/**
 * Formats an instant into YYYY-MM-DD in the configured display timezone (Asia/Kolkata).
 */
export function toTimezoneDateKey(inputDate = new Date(), timeZone = ATTENDANCE_RULES.TIMEZONE) {
  const date = inputDate instanceof Date ? inputDate : new Date(inputDate);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const map = {};
  parts.forEach((p) => {
    if (p.type !== 'literal') map[p.type] = p.value;
  });
  return `${map.year}-${map.month}-${map.day}`;
}

/**
 * Normalizes a YYYY-MM-DD string or Date instant into a canonical UTC midnight Date
 * representing that calendar day in Asia/Kolkata.
 */
export function normalizeAttendanceDate(input = new Date(), timeZone = ATTENDANCE_RULES.TIMEZONE) {
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
    return new Date(`${input.trim()}T00:00:00.000Z`);
  }
  const key = toTimezoneDateKey(input, timeZone);
  return new Date(`${key}T00:00:00.000Z`);
}

/**
 * Extracts { hour, minute } in the target timezone (24-hour clock).
 */
export function getTimezoneClock(inputDate = new Date(), timeZone = ATTENDANCE_RULES.TIMEZONE) {
  const date = inputDate instanceof Date ? inputDate : new Date(inputDate);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const map = {};
  parts.forEach((p) => {
    if (p.type !== 'literal') map[p.type] = Number(p.value);
  });
  return { hour: map.hour === 24 ? 0 : map.hour, minute: map.minute };
}

/**
 * Determines whether a check-in timestamp is LATE or PRESENT based on configurable rules.
 */
export function determineCheckInStatus(checkInDate, rules = ATTENDANCE_RULES) {
  const { hour, minute } = getTimezoneClock(checkInDate, rules.TIMEZONE);
  const checkInMinutes = hour * 60 + minute;
  const cutoffMinutes =
    rules.SHIFT_START_HOUR * 60 + rules.SHIFT_START_MINUTE + rules.LATE_GRACE_MINUTES;
  return checkInMinutes > cutoffMinutes ? 'LATE' : 'PRESENT';
}

/**
 * Calculates actual elapsed working hours between checkIn and checkOut (rounded to 2 decimals).
 */
export function calculateWorkingHours(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 0;
  const start = new Date(checkIn).getTime();
  const end = new Date(checkOut).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 0;
  return Number(((end - start) / 3600000).toFixed(2));
}

/**
 * Returns { startDate, endDate } normalized UTC boundaries for a given month (1-12) and year.
 */
export function getMonthBoundaries(month, year) {
  const m = Number(month);
  const y = Number(year);
  const startDate = new Date(Date.UTC(y, m - 1, 1, 0, 0, 0, 0));
  const endDate = new Date(Date.UTC(y, m, 0, 23, 59, 59, 999));
  return { startDate, endDate };
}

