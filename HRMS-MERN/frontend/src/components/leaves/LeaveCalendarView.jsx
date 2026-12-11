import { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const PILL_STYLES = {
  APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100',
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100',
};

export function LeaveCalendarView({ month, year, entries = [], onMonthChange, onSelectLeave }) {
  const dayEntriesMap = useMemo(() => {
    const map = {};
    const monthStart = Date.UTC(year, month - 1, 1);
    const monthEnd = Date.UTC(year, month, 0);

    entries.forEach((lv) => {
      const s = Math.max(monthStart, new Date(lv.startDate).getTime());
      const e = Math.min(monthEnd, new Date(lv.endDate).getTime());
      const cursor = new Date(s);
      while (cursor.getTime() <= e) {
        const key = cursor.toISOString().slice(0, 10);
        if (!map[key]) map[key] = [];
        map[key].push(lv);
        cursor.setUTCDate(cursor.getUTCDate() + 1);
      }
    });
    return map;
  }, [month, year, entries]);

  const cells = useMemo(() => {
    const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const arr = [];
    for (let i = 0; i < firstWeekday; i += 1) arr.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) {
      const key = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      arr.push({ day: d, key, leaves: dayEntriesMap[key] || [] });
    }
    return arr;
  }, [month, year, dayEntriesMap]);

  const shiftMonth = (delta) => {
    let m = month + delta;
    let y = year;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    onMonthChange?.(m, y);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h3 className="text-base font-semibold text-slate-900">
            {MONTH_NAMES[month - 1]} {year}
          </h3>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Approved
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Pending
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[680px]">
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/70 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {WEEKDAYS.map((d) => (
              <div key={d} className="py-2.5">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 border-x border-b border-slate-100">
            {cells.map((cell, idx) => {
              if (!cell) {
                return <div key={`blank-${idx}`} className="min-h-[92px] bg-slate-50/40" />;
              }
              return (
                <div key={cell.key} className="min-h-[92px] bg-white p-1.5">
                  <span className="inline-block px-1 text-[11px] font-semibold text-slate-500 tabular-nums">
                    {cell.day}
                  </span>
                  <div className="mt-1 space-y-1">
                    {cell.leaves.slice(0, 3).map((lv) => {
                      const emp = typeof lv.employeeId === 'object' ? lv.employeeId : null;
                      return (
                        <button
                          key={lv._id}
                          type="button"
                          onClick={() => onSelectLeave?.(lv)}
                          className={`block w-full truncate rounded border px-1.5 py-0.5 text-left text-[10px] font-medium transition-colors ${
                            PILL_STYLES[lv.status] || PILL_STYLES.PENDING
                          }`}
                        >
                          {emp ? `${emp.firstName} ${emp.lastName.charAt(0)}.` : 'Staff'} · {lv.leaveType}
                        </button>
                      );
                    })}
                    {cell.leaves.length > 3 && (
                      <p className="px-1 text-[10px] font-medium text-slate-400">
                        +{cell.leaves.length - 3} more
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

