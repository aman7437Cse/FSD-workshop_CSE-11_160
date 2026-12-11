import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Clock, Download } from 'lucide-react';
import { attendanceApi } from '../../api/attendanceApi';
import { departmentApi } from '../../api/departmentApi';
import { employeeApi } from '../../api/employeeApi';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { exportToCsv, formatDate } from '../../utils/formatters';
import { Avatar } from '../../components/common/Avatar';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { EmptyState } from '../../components/common/EmptyState';
import { Pagination } from '../../components/common/Pagination';
import { TableSkeleton } from '../../components/common/Skeleton';

function formatIstTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getCurrentIstMonthYear() {
  const key = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
  }).format(new Date());
  const [y, m] = key.split('-').map(Number);
  return { month: m, year: y };
}

export function AttendanceHistoryPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === 'ADMIN';
  const isManagerOrAdmin = user?.role === 'ADMIN' || user?.role === 'MANAGER';

  const [{ month: initM, year: initY }] = useState(() => getCurrentIstMonthYear());
  const [scopeTab, setScopeTab] = useState(isManagerOrAdmin ? 'org' : 'my');
  const [month, setMonth] = useState(initM);
  const [year, setYear] = useState(initY);
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [incompleteOnly, setIncompleteOnly] = useState(false);

  const [records, setRecords] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loading, setLoading] = useState(true);

  const [departments, setDepartments] = useState([]);
  const [employees, setEmployees] = useState([]);

  useEffect(() => {
    if (!isManagerOrAdmin) return;
    Promise.all([departmentApi.list(), employeeApi.list({ limit: 100 })])
      .then(([dRes, eRes]) => {
        setDepartments(dRes.data || []);
        setEmployees(eRes.data || []);
      })
      .catch(() => {});
  }, [isManagerOrAdmin]);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      if (scopeTab === 'my' || !isManagerOrAdmin) {
        const res = await attendanceApi.getMy({
          month,
          year,
          status: statusFilter || undefined,
          page: currentPage,
          limit: pageSize,
        });
        setRecords(res.data?.items || []);
        setMeta(res.data?.meta || { page: currentPage, limit: pageSize, total: 0, totalPages: 1 });
      } else {
        const res = await attendanceApi.list({
          month,
          year,
          departmentId: departmentFilter || undefined,
          employeeId: employeeFilter || undefined,
          status: statusFilter || undefined,
          incompleteOnly: incompleteOnly ? 'true' : undefined,
          page: currentPage,
          limit: pageSize,
        });
        setRecords(res.data?.items || []);
        setMeta(res.meta || { page: currentPage, limit: pageSize, total: 0, totalPages: 1 });
      }
    } catch (err) {
      toast.error('Failed to load attendance history', err.message || 'Please try again.');
    } finally {
      setLoading(false);
    }
  }, [
    scopeTab,
    isManagerOrAdmin,
    month,
    year,
    departmentFilter,
    employeeFilter,
    statusFilter,
    incompleteOnly,
    currentPage,
    pageSize,
    toast,
  ]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const handleExport = async () => {
    if (scopeTab === 'org' && isManagerOrAdmin) {
      try {
        const blob = await attendanceApi.downloadMonthlyCsv({
          month,
          year,
          departmentId: departmentFilter || undefined,
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `attendance-monthly-${year}-${String(month).padStart(2, '0')}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        toast.success('Monthly report exported', 'CSV downloaded from backend.');
      } catch (err) {
        toast.error('Export failed', err.message);
      }
      return;
    }

    exportToCsv(
      'my-attendance-history.csv',
      ['Date', 'Check In (IST)', 'Check Out (IST)', 'Work Hours', 'Status', 'Notes'],
      records.map((r) => [
        r.dateKey,
        formatIstTime(r.checkIn),
        formatIstTime(r.checkOut),
        r.workHours || 0,
        r.status,
        r.notes || '',
      ])
    );
    toast.success('Attendance exported', `Exported ${records.length} personal record(s).`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link to="/attendance">
            <Button variant="outline" size="sm" icon={ArrowLeft}>
              Dashboard
            </Button>
          </Link>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Attendance History
            </h1>
            <p className="text-xs text-slate-500">
              Inspect daily logs, working hours, incomplete checkouts, and monthly reports (IST).
            </p>
          </div>
        </div>
        <Button variant="outline" icon={Download} onClick={handleExport}>
          {scopeTab === 'org' && isManagerOrAdmin ? 'Monthly Report CSV' : 'Export CSV'}
        </Button>
      </div>

      {isManagerOrAdmin && (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setScopeTab('org');
              setCurrentPage(1);
            }}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              scopeTab === 'org'
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {isAdmin ? 'Organization Logs' : 'Team Logs'}
          </button>
          <button
            type="button"
            onClick={() => {
              setScopeTab('my');
              setCurrentPage(1);
            }}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              scopeTab === 'my'
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            My Attendance
          </button>
        </div>
      )}

      <Card padding="p-0" className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={month}
              onChange={(e) => {
                setMonth(Number(e.target.value));
                setCurrentPage(1);
              }}
              aria-label="Select month"
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
            >
              {[
                'January', 'February', 'March', 'April', 'May', 'June',
                'July', 'August', 'September', 'October', 'November', 'December',
              ].map((name, idx) => (
                <option key={name} value={idx + 1}>
                  {name}
                </option>
              ))}
            </select>
            <select
              value={year}
              onChange={(e) => {
                setYear(Number(e.target.value));
                setCurrentPage(1);
              }}
              aria-label="Select year"
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
            >
              {[2026, 2025, 2024].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {scopeTab === 'org' && isAdmin && (
              <select
                value={departmentFilter}
                onChange={(e) => {
                  setDepartmentFilter(e.target.value);
                  setCurrentPage(1);
                }}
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

            {scopeTab === 'org' && isManagerOrAdmin && (
              <select
                value={employeeFilter}
                onChange={(e) => {
                  setEmployeeFilter(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Filter employee"
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
              >
                <option value="">All Employees</option>
                {employees.map((e) => (
                  <option key={e._id} value={e._id}>
                    {e.firstName} {e.lastName}
                  </option>
                ))}
              </select>
            )}

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter status"
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
            >
              <option value="">All Statuses</option>
              <option value="PRESENT">Present</option>
              <option value="LATE">Late</option>
              <option value="HALF_DAY">Half Day</option>
              <option value="ON_LEAVE">On Leave</option>
              <option value="ABSENT">Absent</option>
            </select>

            {scopeTab === 'org' && isManagerOrAdmin && (
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 h-9 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={incompleteOnly}
                  onChange={(e) => {
                    setIncompleteOnly(e.target.checked);
                    setCurrentPage(1);
                  }}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                />
                Incomplete Only
              </label>
            )}
          </div>
        </div>

        {loading ? (
          <TableSkeleton rows={pageSize} cols={6} />
        ) : records.length === 0 ? (
          <EmptyState
            icon={Clock}
            title="No attendance logs found"
            description="Try adjusting the month, status, or employee filters."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Date (IST)</th>
                  {scopeTab === 'org' && <th className="px-4 py-3">Employee</th>}
                  <th className="px-4 py-3">Check In</th>
                  <th className="px-4 py-3">Check Out</th>
                  <th className="px-4 py-3">Work Hours</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {records.map((a) => {
                  const emp = typeof a.employeeId === 'object' ? a.employeeId : null;
                  return (
                    <tr key={a._id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 text-xs font-semibold text-slate-900 tabular-nums">
                        {formatDate(a.date)}
                      </td>
                      {scopeTab === 'org' && (
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <Avatar
                              firstName={emp?.firstName}
                              lastName={emp?.lastName}
                              src={emp?.profileImage}
                              size="xs"
                            />
                            <div>
                              <span className="text-xs font-medium text-slate-800">
                                {emp ? `${emp.firstName} ${emp.lastName}` : '—'}
                              </span>
                              <p className="text-[11px] text-slate-400">
                                {emp?.departmentId?.name || emp?.employeeCode || ''}
                              </p>
                            </div>
                          </div>
                        </td>
                      )}
                      <td className="px-4 py-3 text-xs text-slate-600 tabular-nums">
                        {formatIstTime(a.checkIn)}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 tabular-nums">
                        {formatIstTime(a.checkOut)}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-700 tabular-nums">
                        {a.workHours ? `${a.workHours}h` : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <Badge status={a.status} />
                          {a.isIncomplete && (
                            <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
                              Incomplete
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-500">{a.notes || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          currentPage={meta.page}
          totalItems={meta.total}
          pageSize={meta.limit}
          onPageChange={setCurrentPage}
          onPageSizeChange={(sz) => {
            setPageSize(sz);
            setCurrentPage(1);
          }}
        />
      </Card>
    </div>
  );
}
