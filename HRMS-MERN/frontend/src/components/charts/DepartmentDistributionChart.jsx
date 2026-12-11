import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

const COLORS = ['#4f46e5', '#0f172a', '#3b82f6', '#7c3aed', '#64748b', '#94a3b8'];

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-lg text-xs">
      <p className="font-semibold text-slate-900">{item.name}</p>
      <p className="mt-0.5 text-slate-600 tabular-nums">
        <span className="font-semibold text-slate-900">{item.value}</span> employees
      </p>
    </div>
  );
}

export function DepartmentDistributionChart({ data = [] }) {
  const total = data.reduce((acc, d) => acc + d.value, 0);
  if (!data || data.length === 0 || total === 0) {
    return (
      <div className="flex h-56 items-center justify-center text-xs text-slate-400">
        No department distribution data available.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <div className="relative h-56 w-full sm:w-1/2">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={56}
              outerRadius={82}
              paddingAngle={3}
              dataKey="value"
            >
              {data.map((entry, idx) => (
                <Cell key={entry.name} fill={COLORS[idx % COLORS.length]} stroke="none" />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-bold text-slate-900 tabular-nums">{total}</span>
          <span className="text-[11px] text-slate-500">Total Staff</span>
        </div>
      </div>

      <div className="flex-1 space-y-2">
        {data.map((item, idx) => {
          const pct = total > 0 ? Math.round((item.value / total) * 100) : 0;
          return (
            <div key={item.name} className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: COLORS[idx % COLORS.length] }}
                />
                <span className="truncate font-medium text-slate-700">{item.name}</span>
              </div>
              <span className="shrink-0 font-semibold text-slate-900 tabular-nums">
                {item.value} <span className="font-normal text-slate-400">({pct}%)</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

