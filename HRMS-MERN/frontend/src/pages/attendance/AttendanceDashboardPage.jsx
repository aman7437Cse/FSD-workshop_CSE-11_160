import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import {
  AlertTriangle,
  Clock,
  Download,
  History,
  LogIn,
  LogOut,
  Plus,
  UserCheck,
  UserX,
} from 'lucide-react';
import { attendanceApi } from '../../api/attendanceApi';
import { departmentApi } from '../../api/departmentApi';
import { employeeApi } from '../../api/employeeApi';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Avatar } from '../../components/common/Avatar';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { EmptyState } from '../../components/common/EmptyState';
import { Input } from '../../components/common/Input';
import { Modal } from '../../components/common/Modal';
import { Select } from '../../components/common/Select';
import { TableSkeleton } from '../../components/common/Skeleton';
import { StatCard } from '../../components/common/StatCard';
import { MonthlyCalendar } from '../../components/attendance/MonthlyCalendar';
import { MonthlyAttendanceChart } from '../../components/charts/MonthlyAttendanceChart';

function formatIstTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getIstParts(date = new Date()) {
  const key = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
  const [y, m] = key.split('-').map(Number);
  return { key, year: y, month: m };
}

export function AttendanceDashboardPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === 'ADMIN';
  const isManagerOrAdmin = user?.role === 'ADMIN' || user?.role === 'MANAGER';

  const [{ key: initialIstKey, month: initMonth, year: initYear }] = useState(() => getIstParts());
  const [nowClock, setNowClock] = useState(() => new Date());

  const [calMonth, setCalMonth] = useState(initMonth);
  const [calYear, setCalYear] = useState(initYear);
  const [myData, setMyData] = useState(null);
  const [loadingMy, setLoadingMy] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  // Admin / Manager Roster & Report State
  const [rosterDate, setRosterDate] = useState(initialIstKey);
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [rosterData, setRosterData] = useState(null);
  const [reportData, setReportData] = useState(null);
  const [loadingRoster, setLoadingRoster] = useState(false);

  const [departments, setDepartments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [manualOpen, setManualOpen] = useState(false);

  const { register, handleSubmit, reset } = useForm({
    defaultValues: {
      employeeId: '',
      date: initialIstKey,
      status: 'PRESENT',
      notes: '',
    },
  });

  useEffect(() => {
    const timer = setInterval(() => setNowClock(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const loadMyAttendance = useCallback(async () => {
    setLoadingMy(true);
    try {
      const res = await attendanceApi.getMy({ month: calMonth, year: calYear, limit: 31 });
      setMyData(res.data);
    } catch (err) {
      toast.error('Failed to load personal attendance', err.message || 'Please try again.');
    } finally {
      setLoadingMy(false);
    }
  }, [calMonth, calYear, toast]);

  const loadOrgRoster = useCallback(async () => {
    if (!isManagerOrAdmin) return;
    setLoadingRoster(true);
    try {
      const [rosterRes, reportRes] = await Promise.all([
        attendanceApi.list({
          date: rosterDate,
          departmentId: departmentFilter || undefined,
          employeeId: employeeFilter || undefined,
          status: statusFilter || undefined,
          limit: 50,
        }),
        attendanceApi.monthlyReport({
          month: calMonth,
          year: calYear,
          departmentId: departmentFilter || undefined,
        }),
      ]);
      setRosterData(rosterRes.data);
      setReportData(reportRes.data);
    } catch (err) {
      toast.error('Failed to load attendance roster', err.message || 'Please try again.');
    } finally {
      setLoadingRoster(false);
    }
  }, [
    isManagerOrAdmin,
    rosterDate,
    departmentFilter,
    employeeFilter,
    statusFilter,
    calMonth,
    calYear,
    toast,
  ]);

  useEffect(() => {
    loadMyAttendance();
  }, [loadMyAttendance]);

  useEffect(() => {
    loadOrgRoster();
  }, [loadOrgRoster]);

  useEffect(() => {
    if (!isManagerOrAdmin) return;
    Promise.all([departmentApi.list(), employeeApi.list({ limit: 100 })])
      .then(([dRes, eRes]) => {
        setDepartments(dRes.data || []);
        const emps = eRes.data || [];
        setEmployees(emps);
        if (emps.length > 0) {
          reset((prev) => ({ ...prev, employeeId: prev.employeeId || emps[0]._id }));
        }
      })
      .catch(() => {});
  }, [isManagerOrAdmin, reset]);

  const handleCheckIn = async () => {
    setActionLoading(true);
    try {
      const res = await attendanceApi.checkIn({ notes: 'Web console check-in' });
      toast.success('Checked in', res.message);
      await Promise.all([loadMyAttendance(), loadOrgRoster()]);
    } catch (err) {
      toast.error('Check-in blocked', err.message || 'Unable to check in.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCheckOut = async () => {
    setActionLoading(true);
    try {
      const res = await attendanceApi.checkOut({ notes: 'Web console check-out' });
      toast.success('Checked out', res.message);
      await Promise.all([loadMyAttendance(), loadOrgRoster()]);
    } catch (err) {
      toast.error('Check-out blocked', err.message || 'Unable to check out.');
    } finally {
      setActionLoading(false);
    }
  };

  const onSubmitManual = async (values) => {
    try {
      const payload = {
        employeeId: values.employeeId,
        date: values.date,
        status: values.status,
        checkIn: values.checkInTime
          ? new Date(`${values.date}T${values.checkInTime}:00+05:30`).toISOString()
          : null,
        checkOut: values.checkOutTime
          ? new Date(`${values.date}T${values.checkOutTime}:00+05:30`).toISOString()
          : null,
        notes: values.notes || '',
      };
      await attendanceApi.manual(payload);
      toast.success('Attendance saved', 'Manual attendance entry recorded.');
      setManualOpen(false);
      await Promise.all([loadMyAttendance(), loadOrgRoster()]);
    } catch (err) {
      toast.error('Failed to save attendance', err.message || 'Check timestamps.');
    }
  };

  const handleDownloadMonthlyCsv = async () => {
    try {
      const blob = await attendanceApi.downloadMonthlyCsv({
        month: calMonth,
        year: calYear,
        departmentId: departmentFilter || undefined,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `attendance-report-${calYear}-${String(calMonth).padStart(2, '0')}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('Monthly report exported', 'CSV downloaded successfully.');
    } catch (err) {
      toast.error('Export failed', err.message || 'Could not generate CSV report.');
    }
  };

  const todayRecord = myData?.today;
  const mySummary = myData?.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Attendance Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track daily check-ins, working hours, and monthly attendance in Asia/Kolkata (IST).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/attendance/history">
            <Button variant="outline" icon={History}>
              Attendance History
            </Button>
          </Link>
          {isManagerOrAdmin && (
            <Button variant="outline" icon={Download} onClick={handleDownloadMonthlyCsv}>
              Monthly Report CSV
            </Button>
          )}
          {isAdmin && (
            <Button icon={Plus} onClick={() => setManualOpen(true)}>
              Manual Entry
            </Button>
          )}
        </div>
      </div>

      {/* Live Check-in Console + Personal Monthly Summary KPIs */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-5 flex flex-col justify-between bg-gradient-to-br from-white to-slate-50/70">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                My Daily Shift (IST)
              </span>
              {loadingMy ? (
                <span className="h-5 w-20 animate-pulse rounded-full bg-slate-200" />
              ) : todayRecord ? (
                <Badge status={todayRecord.status} />
              ) : (
                <Badge label="Not Checked In" />
              )}
            </div>

            <div className="mt-4 flex items-baseline gap-2">
              <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                {nowClock.toLocaleTimeString('en-IN', {
                  timeZone: 'Asia/Kolkata',
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}
              </span>
              <span className="text-xs font-medium text-slate-500">IST (UTC+05:30)</span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {nowClock.toLocaleDateString('en-IN', {
                timeZone: 'Asia/Kolkata',
                weekday: 'long',
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}
            </p>
          </div>

          <div className="mt-6 space-y-3 border-t border-slate-100 pt-4">
            <div className="grid grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-lg border border-slate-200/70 bg-white p-2.5">
                <span className="text-slate-400">Check In</span>
                <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                  {formatIstTime(todayRecord?.checkIn)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200/70 bg-white p-2.5">
                <span className="text-slate-400">Check Out</span>
                <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                  {formatIstTime(todayRecord?.checkOut)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200/70 bg-white p-2.5">
                <span className="text-slate-400">Work Hours</span>
                <p className="mt-0.5 font-semibold text-indigo-700 tabular-nums">
                  {todayRecord?.workHours ? `${todayRecord.workHours}h` : '—'}
                </p>
              </div>
            </div>

            <div className="flex gap-2.5">
              <Button
                className="flex-1"
                icon={LogIn}
                loading={actionLoading}
                onClick={handleCheckIn}
                disabled={loadingMy || Boolean(todayRecord?.checkIn) || todayRecord?.status === 'ON_LEAVE'}
              >
                Check In
              </Button>
              <Button
                variant="navy"
                className="flex-1"
                icon={LogOut}
                loading={actionLoading}
                onClick={handleCheckOut}
                disabled={loadingMy || !todayRecord?.checkIn || Boolean(todayRecord?.checkOut)}
              >
                Check Out
              </Button>
            </div>
          </div>
        </Card>

        <div className="lg:col-span-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <StatCard
            title="Monthly Working Hours"
            value={`${mySummary?.totalWorkHours ?? 0}h`}
            subtitle={`Avg ${mySummary?.averageWorkHours ?? 0}h per completed shift`}
            icon={Clock}
            accent="indigo"
          />
          <StatCard
            title="Present Days (Month)"
            value={mySummary?.presentDays ?? 0}
            subtitle={`Out of ${mySummary?.totalDays ?? 0} logged days`}
            icon={UserCheck}
            accent="emerald"
          />
          <StatCard
            title="Late Arrivals (Month)"
            value={mySummary?.lateDays ?? 0}
            subtitle="Check-in after 10:15 AM IST"
            icon={AlertTriangle}
            accent="amber"
          />
          <StatCard
            title="Half / Incomplete Days"
            value={(mySummary?.halfDays ?? 0) + (mySummary?.incompleteDays ?? 0)}
            subtitle={`${mySummary?.incompleteDays ?? 0} missing checkout`}
            icon={UserX}
            accent="rose"
          />
        </div>
      </div>

      {/* Calendar View + Monthly Attendance Chart */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader
            title="Monthly Attendance Calendar"
            subtitle="Click any date to inspect IST timestamps and work hours"
          />
          <div className="mt-4">
            <MonthlyCalendar
              month={calMonth}
              year={calYear}
              records={myData?.calendarRecords || []}
              onMonthChange={(m, y) => {
                setCalMonth(m);
                setCalYear(y);
              }}
            />
          </div>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader
            title={
              isManagerOrAdmin
                ? 'Organization / Team Monthly Trend'
                : 'My Monthly Working Hours'
            }
            subtitle={
              isManagerOrAdmin
                ? 'Daily check-in distribution across selected month & department'
                : 'Daily logged work hours across the selected month'
            }
          />
          <div className="mt-4">
            {isManagerOrAdmin ? (
              <MonthlyAttendanceChart data={reportData?.dailyTrend || []} mode="org" />
            ) : (
              <MonthlyAttendanceChart data={myData?.calendarRecords || []} mode="personal" />
            )}
          </div>
        </Card>
      </div>

      {/* Admin / Manager Daily Attendance Roster */}
      {isManagerOrAdmin && (
        <Card padding="p-0" className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                {isAdmin ? 'Organization Daily Roster' : 'Team Daily Roster'}
              </h2>
              {rosterData?.summary && (
                <p className="mt-0.5 text-xs text-slate-500">
                  Present: <strong>{rosterData.summary.present}</strong> · Late:{' '}
                  <strong>{rosterData.summary.late}</strong> · On Leave:{' '}
                  <strong>{rosterData.summary.onLeave}</strong> · Not Checked In / Absent:{' '}
                  <strong className="text-rose-600">{rosterData.summary.unmarkedAbsent}</strong>
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={rosterDate}
                onChange={(e) => setRosterDate(e.target.value)}
                aria-label="Roster date"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
              />
              {isAdmin && (
                <select
                  value={departmentFilter}
                  onChange={(e) => setDepartmentFilter(e.target.value)}
                  aria-label="Filter department"
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
                >
                  <option value="">All Departments</option>
                  {departments.map((d) => (
                    <option key={d._id} value={d._id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              )}
              <select
                value={employeeFilter}
                onChange={(e) => setEmployeeFilter(e.target.value)}
                aria-label="Filter employee"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
              >
                <option value="">All Employees</option>
                {employees.map((e) => (
                  <option key={e._id} value={e._id}>
                    {e.firstName} {e.lastName}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter status"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
              >
                <option value="">All Statuses</option>
                <option value="PRESENT">Present</option>
                <option value="LATE">Late</option>
                <option value="HALF_DAY">Half Day</option>
                <option value="ON_LEAVE">On Leave</option>
                <option value="ABSENT">Absent</option>
              </select>
            </div>
          </div>

          {loadingRoster ? (
            <TableSkeleton rows={6} cols={6} />
          ) : !rosterData?.items?.length ? (
            <EmptyState
              icon={Clock}
              title="No attendance records for this filter"
              description="Try choosing another date or clearing your filters."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3">Employee</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Check In (IST)</th>
                    <th className="px-4 py-3">Check Out (IST)</th>
                    <th className="px-4 py-3">Work Hours</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {rosterData.items.map((rec) => {
                    const emp = rec.employeeId;
                    return (
                      <tr key={rec._id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2.5">
                            <Avatar
                              firstName={emp?.firstName}
                              lastName={emp?.lastName}
                              src={emp?.profileImage}
                              size="xs"
                            />
                            <div>
                              <Link
                                to={`/employees/${emp?._id}`}
                                className="text-xs font-semibold text-slate-900 hover:text-indigo-600"
                              >
                                {emp ? `${emp.firstName} ${emp.lastName}` : '—'}
                              </Link>
                              <p className="text-[11px] text-slate-400">{emp?.employeeCode}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {emp?.departmentId?.name || '—'}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700 tabular-nums">
                          {formatIstTime(rec.checkIn)}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700 tabular-nums">
                          {formatIstTime(rec.checkOut)}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-slate-800 tabular-nums">
                          {rec.workHours ? `${rec.workHours}h` : '—'}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <Badge status={rec.status} />
                            {rec.isIncomplete && (
                              <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
                                Incomplete
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-500">{rec.notes || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {rosterData?.absentEmployees?.length > 0 && (
            <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-3">
              <p className="text-xs text-slate-600">
                <span className="font-semibold text-slate-800">
                  Not Checked In ({rosterData.absentEmployees.length}):
                </span>{' '}
                {rosterData.absentEmployees
                  .map((e) => `${e.firstName} ${e.lastName}`)
                  .join(', ')}
              </p>
            </div>
          )}
        </Card>
      )}

      {/* Admin Manual Attendance Modal */}
      {isAdmin && (
        <Modal
          isOpen={manualOpen}
          onClose={() => setManualOpen(false)}
          title="Manual Attendance Entry"
          subtitle="Create or correct an employee's attendance record (Asia/Kolkata)"
        >
          <form onSubmit={handleSubmit(onSubmitManual)} className="space-y-4">
            <Select
              label="Employee"
              required
              options={employees.map((e) => ({
                value: e._id,
                label: `${e.firstName} ${e.lastName} (${e.employeeCode})`,
              }))}
              {...register('employeeId', { required: true })}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input label="Date" type="date" required {...register('date', { required: true })} />
              <Select
                label="Status"
                required
                options={[
                  { value: 'PRESENT', label: 'Present' },
                  { value: 'LATE', label: 'Late' },
                  { value: 'HALF_DAY', label: 'Half Day' },
                  { value: 'ABSENT', label: 'Absent' },
                  { value: 'ON_LEAVE', label: 'On Leave' },
                ]}
                {...register('status')}
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input label="Check-In Time (IST)" type="time" {...register('checkInTime')} />
              <Input label="Check-Out Time (IST)" type="time" {...register('checkOutTime')} />
            </div>
            <Input label="Notes" placeholder="Reason for manual adjustment" {...register('notes')} />
            <div className="flex justify-end gap-2.5 pt-2">
              <Button variant="outline" onClick={() => setManualOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Save Attendance</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
