import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, AlertTriangle } from 'lucide-react';
import { Badge } from '../common/Badge';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const STATUS_DOT = {
  PRESENT: 'bg-emerald-500',
  LATE: 'bg-amber-500',
  HALF_DAY: 'bg-indigo-500',
  ON_LEAVE: 'bg-blue-400',
  ABSENT: 'bg-rose-500',
};

function formatIstTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function MonthlyCalendar({ month, year, records = [], onMonthChange }) {
  const [selectedDayKey, setSelectedDayKey] = useState(null);

  const recordMap = useMemo(() => {
    const map = {};
    records.forEach((r) => {
      if (r.dateKey) map[r.dateKey] = r;
    });
    return map;
  }, [records]);

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
    const totalDays = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const cells = [];
    for (let i = 0; i < firstWeekday; i += 1) cells.push(null);
    for (let d = 1; d <= totalDays; d += 1) {
      const key = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, key, record: recordMap[key] || null });
    }
    return cells;
  }, [month, year, recordMap]);

  const selectedRecord = selectedDayKey ? recordMap[selectedDayKey] : null;

  const shiftMonth = (delta) => {
    let nextM = month + delta;
    let nextY = year;
    if (nextM < 1) {
      nextM = 12;
      nextY -= 1;
    } else if (nextM > 12) {
      nextM = 1;
      nextY += 1;
    }
    setSelectedDayKey(null);
    onMonthChange?.(nextM, nextY);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold text-slate-900">
          {MONTH_NAMES[month - 1]} {year}
        </h4>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-400">
        {WEEKDAYS.map((w) => (
          <div key={w} className="py-1">
            {w}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {calendarCells.map((cell, idx) => {
          if (!cell) return <div key={`empty-${idx}`} className="h-11" />;
          const rec = cell.record;
          const isSelected = selectedDayKey === cell.key;
          return (
            <button
              key={cell.key}
              type="button"
              onClick={() => setSelectedDayKey(cell.key)}
              className={`flex h-11 flex-col items-center justify-center rounded-lg border text-xs transition-all ${
                isSelected
                  ? 'border-indigo-500 bg-indigo-50/70 font-semibold text-indigo-900 ring-2 ring-indigo-500/15'
                  : rec
                    ? 'border-slate-200/80 bg-white hover:border-slate-300'
                    : 'border-transparent bg-slate-50/60 text-slate-400 hover:bg-slate-100/70'
              }`}
            >
              <span className="tabular-nums leading-none">{cell.day}</span>
              {rec && (
                <span
                  className={`mt-1.5 h-1.5 w-1.5 rounded-full ${
                    STATUS_DOT[rec.status] || 'bg-slate-400'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-500" /> Present
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-amber-500" /> Late
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-indigo-500" /> Half Day
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-blue-400" /> On Leave
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-rose-500" /> Absent
        </span>
      </div>

      {selectedDayKey && (
        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-900">{selectedDayKey}</span>
            {selectedRecord ? (
              <Badge status={selectedRecord.status} />
            ) : (
              <span className="text-slate-400">No record</span>
            )}
          </div>
          {selectedRecord && (
            <div className="mt-2 flex flex-wrap items-center gap-4 text-slate-600 tabular-nums">
              <span>In: {formatIstTime(selectedRecord.checkIn)} IST</span>
              <span>Out: {formatIstTime(selectedRecord.checkOut)} IST</span>
              <span>Hours: {selectedRecord.workHours ? `${selectedRecord.workHours}h` : '—'}</span>
              {selectedRecord.isIncomplete && (
                <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                  <AlertTriangle className="h-3.5 w-3.5" /> Missing checkout
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
