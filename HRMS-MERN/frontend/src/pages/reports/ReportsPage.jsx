import { useCallback, useEffect, useMemo, useState } from 'react';
import { Building2, CalendarOff, Clock, Download, Users, Wallet } from 'lucide-react';
import { departmentApi } from '../../api/departmentApi';
import { reportApi } from '../../api/reportApi';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatCurrency } from '../../utils/formatters';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { EmptyState } from '../../components/common/EmptyState';
import { TableSkeleton } from '../../components/common/Skeleton';
import { DepartmentDistributionChart } from '../../components/charts/DepartmentDistributionChart';

const ALL_TABS = [
  { id: 'employees', label: 'Employee Report', icon: Users, roles: ['ADMIN', 'MANAGER'] },
  { id: 'departments', label: 'Department Report', icon: Building2, roles: ['ADMIN', 'MANAGER'] },
  { id: 'attendance', label: 'Attendance Report', icon: Clock, roles: ['ADMIN', 'MANAGER'] },
  { id: 'leaves', label: 'Leave Report', icon: CalendarOff, roles: ['ADMIN', 'MANAGER'] },
  { id: 'payroll', label: 'Payroll Report', icon: Wallet, roles: ['ADMIN'] },
];

export function ReportsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === 'ADMIN';

  const visibleTabs = useMemo(
    () => ALL_TABS.filter((t) => t.roles.includes(user?.role)),
    [user?.role]
  );

  const [activeTab, setActiveTab] = useState('employees');
  const [departments, setDepartments] = useState([]);
  const [departmentId, setDepartmentId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('2026');

  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAdmin) return;
    departmentApi
      .list()
      .then((res) => setDepartments(res.data || []))
      .catch(() => {});
  }, [isAdmin]);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        departmentId: departmentId || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        month: month || undefined,
        year: activeTab === 'payroll' && year ? year : undefined,
      };
      const res = await reportApi[activeTab](params);
      setReportData(res.data);
    } catch (err) {
      toast.error('Failed to load report', err.message || 'Please try again.');
    } finally {
      setLoading(false);
    }
  }, [activeTab, departmentId, startDate, endDate, month, year, toast]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleExport = async () => {
    try {
      const params = {
        departmentId: departmentId || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        month: month || undefined,
        year: activeTab === 'payroll' && year ? year : undefined,
      };
      const blob = await reportApi.downloadCsv(activeTab, params);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${activeTab}-report.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('CSV exported', `Downloaded ${activeTab} report.`);
    } catch (err) {
      toast.error('Export failed', err.message);
    }
  };

  const rows = reportData?.rows || [];

  const deptChartSeries = useMemo(() => {
    if (activeTab !== 'departments') return [];
    return rows.map((r) => ({ name: r.name, value: r.totalEmployees }));
  }, [activeTab, rows]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Reports &amp; Analytics
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Live MongoDB aggregated reports with date filtering and CSV export.
          </p>
        </div>
        <Button icon={Download} onClick={handleExport}>
          Export CSV
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {visibleTabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Filters Toolbar */}
      <Card padding="p-4">
        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && activeTab !== 'departments' && (
            <select
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              aria-label="Filter department"
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name}
                </option>
              ))}
            </select>
          )}

          {['employees', 'attendance', 'leaves'].includes(activeTab) && (
            <>
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <span>From:</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
                />
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <span>To:</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
                />
              </div>
            </>
          )}

          {activeTab === 'payroll' && (
            <>
              <select
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                aria-label="Payroll month"
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
              >
                <option value="">All Months</option>
                {[
                  'January', 'February', 'March', 'April', 'May', 'June',
                  'July', 'August', 'September', 'October', 'November', 'December',
                ].map((m, idx) => (
                  <option key={m} value={idx + 1}>
                    {m}
                  </option>
                ))}
              </select>
              <select
                value={year}
                onChange={(e) => setYear(e.target.value)}
                aria-label="Payroll year"
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
              >
                <option value="2026">2026</option>
                <option value="2027">2027</option>
                <option value="2025">2025</option>
              </select>
            </>
          )}

          {(departmentId || startDate || endDate || month) && (
            <button
              type="button"
              onClick={() => {
                setDepartmentId('');
                setStartDate('');
                setEndDate('');
                setMonth('');
              }}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              Reset filters
            </button>
          )}
        </div>
      </Card>

      {activeTab === 'departments' && deptChartSeries.length > 0 && (
        <Card>
          <CardHeader title="Department Headcount Distribution" />
          <div className="mt-4">
            <DepartmentDistributionChart data={deptChartSeries} />
          </div>
        </Card>
      )}

      {/* Report Table */}
      <Card padding="p-0" className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h3 className="text-sm font-semibold text-slate-900">
            {ALL_TABS.find((t) => t.id === activeTab)?.label} ({rows.length})
          </h3>
          {activeTab === 'payroll' && reportData?.totals && (
            <span className="text-xs font-semibold text-slate-700 tabular-nums">
              Total Net: {formatCurrency(reportData.totals.net)}
            </span>
          )}
        </div>

        {loading ? (
          <TableSkeleton rows={6} cols={6} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No matching report records"
            description="Adjust your date or department filters to view results."
          />
        ) : (
          <div className="overflow-x-auto">
            {activeTab === 'employees' && (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3">ID</th>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Designation</th>
                    <th className="px-4 py-3">Joining Date</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r) => (
                    <tr key={r._id}>
                      <td className="px-5 py-3 font-mono text-slate-500">{r.employeeCode}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{r.fullName}</td>
                      <td className="px-4 py-3 text-slate-600">{r.email}</td>
                      <td className="px-4 py-3 text-slate-600">{r.department}</td>
                      <td className="px-4 py-3 text-slate-600">{r.designation}</td>
                      <td className="px-4 py-3 tabular-nums">{r.joiningDate}</td>
                      <td className="px-5 py-3">
                        <Badge status={r.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {activeTab === 'departments' && (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3">Code</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Manager</th>
                    <th className="px-4 py-3">Employees</th>
                    <th className="px-4 py-3">Approved Leave Days</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r) => (
                    <tr key={r._id}>
                      <td className="px-5 py-3 font-mono text-slate-500">{r.code}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{r.name}</td>
                      <td className="px-4 py-3 text-slate-600">{r.manager}</td>
                      <td className="px-4 py-3 font-semibold tabular-nums">{r.totalEmployees}</td>
                      <td className="px-4 py-3 tabular-nums">{r.approvedLeaveDays}d</td>
                      <td className="px-5 py-3">
                        <Badge
                          label={r.status}
                          variant={r.status === 'Active' ? 'success' : 'neutral'}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {activeTab === 'attendance' && (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3">ID</th>
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Present</th>
                    <th className="px-4 py-3">Late</th>
                    <th className="px-4 py-3">Hours</th>
                    <th className="px-5 py-3 text-right">Attendance %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r) => (
                    <tr key={r._id}>
                      <td className="px-5 py-3 font-mono text-slate-500">{r.employeeCode}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{r.fullName}</td>
                      <td className="px-4 py-3 text-slate-600">{r.department}</td>
                      <td className="px-4 py-3 tabular-nums">{r.presentDays}</td>
                      <td className="px-4 py-3 tabular-nums">{r.lateDays}</td>
                      <td className="px-4 py-3 tabular-nums">{r.totalWorkHours}h</td>
                      <td className="px-5 py-3 text-right font-semibold tabular-nums">
                        {r.attendanceRate}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {activeTab === 'leaves' && (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3">ID</th>
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Requests</th>
                    <th className="px-4 py-3">Approved</th>
                    <th className="px-4 py-3">Pending</th>
                    <th className="px-5 py-3 text-right">Balances (C / S / E)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r) => (
                    <tr key={r._id}>
                      <td className="px-5 py-3 font-mono text-slate-500">{r.employeeCode}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{r.fullName}</td>
                      <td className="px-4 py-3 text-slate-600">{r.department}</td>
                      <td className="px-4 py-3 tabular-nums">{r.totalRequests}</td>
                      <td className="px-4 py-3 tabular-nums">{r.approvedDays}d</td>
                      <td className="px-4 py-3 tabular-nums">{r.pendingDays}d</td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums">
                        {r.remainingCasual} / {r.remainingSick} / {r.remainingEarned}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {activeTab === 'payroll' && (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3">ID</th>
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Period</th>
                    <th className="px-4 py-3">Gross Pay</th>
                    <th className="px-4 py-3">Deductions</th>
                    <th className="px-4 py-3">Net Pay</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r) => (
                    <tr key={r._id}>
                      <td className="px-5 py-3 font-mono text-slate-500">{r.employeeCode}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{r.fullName}</td>
                      <td className="px-4 py-3 text-slate-600">{r.department}</td>
                      <td className="px-4 py-3 tabular-nums">{r.period}</td>
                      <td className="px-4 py-3 tabular-nums">{formatCurrency(r.grossPay)}</td>
                      <td className="px-4 py-3 text-rose-600 tabular-nums">
                        - {formatCurrency(r.totalDeductions)}
                      </td>
                      <td className="px-4 py-3 font-bold tabular-nums">{formatCurrency(r.netPay)}</td>
                      <td className="px-5 py-3">
                        <Badge status={r.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
