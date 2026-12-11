import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  CalendarPlus,
  Clock,
  Download,
  LogIn,
  LogOut,
  Wallet,
} from 'lucide-react';
import { attendanceApi } from '../../api/attendanceApi';
import { payrollApi } from '../../api/payrollApi';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { MonthlyAttendanceChart } from '../../components/charts/MonthlyAttendanceChart';

function formatIstTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function EmployeeDashboard({ data, onRefresh }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [checking, setChecking] = useState(false);

  const {
    todayAttendance,
    monthlyAttendanceSummary = {},
    leaveBalance = {},
    recentLeaveApplications = [],
    latestPayroll,
    personalNotifications = [],
    personalHoursChart = [],
  } = data;

  const handleCheckIn = async () => {
    setChecking(true);
    try {
      const res = await attendanceApi.checkIn({ notes: 'Dashboard check-in' });
      toast.success('Checked in', res.message);
      onRefresh?.();
    } catch (err) {
      toast.error('Check-in blocked', err.message);
    } finally {
      setChecking(false);
    }
  };

  const handleCheckOut = async () => {
    setChecking(true);
    try {
      const res = await attendanceApi.checkOut({ notes: 'Dashboard check-out' });
      toast.success('Checked out', res.message);
      onRefresh?.();
    } catch (err) {
      toast.error('Check-out blocked', err.message);
    } finally {
      setChecking(false);
    }
  };

  const handleDownloadLatestSlip = async () => {
    if (!latestPayroll) return;
    try {
      const blob = await payrollApi.downloadSlipPdf(latestPayroll._id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Payslip-${user?.employeeCode || 'EMP'}-${latestPayroll.year}-${String(latestPayroll.month).padStart(2, '0')}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('Payslip downloaded', 'PDF saved.');
    } catch (err) {
      toast.error('Download failed', err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Welcome back, {user?.firstName}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Your daily attendance, leave balances, payslips, and personal alerts at a glance.
          </p>
        </div>
        <Link to="/leaves/apply">
          <Button size="sm" icon={CalendarPlus}>
            Apply for Leave
          </Button>
        </Link>
      </div>

      {/* Top Grid: Today Attendance + Monthly Summary + Leave Balance */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                Today&rsquo;s Attendance (IST)
              </span>
              {todayAttendance ? (
                <Badge status={todayAttendance.status} />
              ) : (
                <Badge label="Not Checked In" />
              )}
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
                <span className="text-slate-400">Check In</span>
                <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                  {formatIstTime(todayAttendance?.checkIn)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
                <span className="text-slate-400">Check Out</span>
                <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                  {formatIstTime(todayAttendance?.checkOut)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
                <span className="text-slate-400">Hours</span>
                <p className="mt-0.5 font-semibold text-indigo-700 tabular-nums">
                  {todayAttendance?.workHours ? `${todayAttendance.workHours}h` : '—'}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 flex gap-2.5">
            <Button
              className="flex-1"
              size="sm"
              icon={LogIn}
              loading={checking}
              onClick={handleCheckIn}
              disabled={Boolean(todayAttendance?.checkIn) || todayAttendance?.status === 'ON_LEAVE'}
            >
              Check In
            </Button>
            <Button
              variant="navy"
              className="flex-1"
              size="sm"
              icon={LogOut}
              loading={checking}
              onClick={handleCheckOut}
              disabled={!todayAttendance?.checkIn || Boolean(todayAttendance?.checkOut)}
            >
              Check Out
            </Button>
          </div>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader
            title="Monthly Attendance Summary"
            action={<Clock className="h-4 w-4 text-slate-400" />}
          />
          <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg border border-slate-100 p-3">
              <dt className="text-slate-500">Present Days</dt>
              <dd className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                {monthlyAttendanceSummary.presentDays ?? 0}
              </dd>
            </div>
            <div className="rounded-lg border border-slate-100 p-3">
              <dt className="text-slate-500">Late Arrivals</dt>
              <dd className="mt-1 text-lg font-bold text-amber-600 tabular-nums">
                {monthlyAttendanceSummary.lateDays ?? 0}
              </dd>
            </div>
            <div className="rounded-lg border border-slate-100 p-3">
              <dt className="text-slate-500">Half Days</dt>
              <dd className="mt-1 text-lg font-bold text-indigo-600 tabular-nums">
                {monthlyAttendanceSummary.halfDays ?? 0}
              </dd>
            </div>
            <div className="rounded-lg border border-slate-100 p-3">
              <dt className="text-slate-500">Total Hours</dt>
              <dd className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                {monthlyAttendanceSummary.totalWorkHours ?? 0}h
              </dd>
            </div>
          </dl>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader
            title="Leave Balance"
            action={
              <Link to="/leaves" className="text-xs font-medium text-indigo-600">
                View all
              </Link>
            }
          />
          <dl className="mt-4 space-y-3 text-xs">
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Casual Leave</dt>
              <dd className="font-bold text-slate-900 tabular-nums">{leaveBalance.casual ?? 0}d</dd>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Sick Leave</dt>
              <dd className="font-bold text-slate-900 tabular-nums">{leaveBalance.sick ?? 0}d</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Earned Leave</dt>
              <dd className="font-bold text-slate-900 tabular-nums">{leaveBalance.earned ?? 0}d</dd>
            </div>
          </dl>
        </Card>
      </div>

      {/* Work Hours Chart & Latest Payroll */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader
            title="My Monthly Working Hours"
            subtitle="Daily logged shift hours this month"
          />
          <div className="mt-4">
            {personalHoursChart.length === 0 ? (
              <div className="flex h-64 items-center justify-center text-xs text-slate-400">
                No attendance logs recorded this month yet.
              </div>
            ) : (
              <MonthlyAttendanceChart
                data={personalHoursChart.map((d) => ({
                  dateKey: `2026-12-${d.day}`,
                  workHours: d.hours,
                }))}
                mode="personal"
              />
            )}
          </div>
        </Card>

        <Card className="lg:col-span-5 flex flex-col justify-between">
          <div>
            <CardHeader
              title="Latest Payroll Information"
              action={<Wallet className="h-4 w-4 text-indigo-600" />}
            />
            {latestPayroll ? (
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">
                    Period {String(latestPayroll.month).padStart(2, '0')}/{latestPayroll.year}
                  </span>
                  <Badge status={latestPayroll.status} />
                </div>
                <p className="text-3xl font-bold text-slate-900 tabular-nums">
                  {formatCurrency(latestPayroll.netPay)}
                </p>
                <p className="text-xs text-slate-500">
                  Gross {formatCurrency(latestPayroll.grossPay)} · Deductions{' '}
                  {formatCurrency(latestPayroll.totalDeductions)}
                </p>
              </div>
            ) : (
              <p className="py-10 text-center text-xs text-slate-400">
                No published payslips available yet.
              </p>
            )}
          </div>

          <div className="mt-5 flex gap-2">
            <Link to="/payroll/slips" className="flex-1">
              <Button variant="outline" size="sm" className="w-full">
                All Salary Slips
              </Button>
            </Link>
            {latestPayroll && (
              <Button size="sm" icon={Download} onClick={handleDownloadLatestSlip}>
                PDF Slip
              </Button>
            )}
          </div>
        </Card>
      </div>

      {/* Recent Leaves & Personal Notifications */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader
            title="Recent Leave Applications"
            action={
              <Link to="/leaves" className="text-xs font-medium text-indigo-600">
                History
              </Link>
            }
          />
          <div className="mt-4 divide-y divide-slate-100">
            {recentLeaveApplications.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">No leave requests submitted.</p>
            ) : (
              recentLeaveApplications.map((lv) => (
                <div key={lv._id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {lv.leaveType} · {lv.totalDays} day(s)
                    </p>
                    <p className="text-slate-500">
                      {formatDate(lv.startDate)} – {formatDate(lv.endDate)}
                    </p>
                  </div>
                  <Badge status={lv.status} />
                </div>
              ))
            )}
          </div>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader
            title="Personal Notifications"
            action={
              <Link to="/notifications" className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600">
                <Bell className="h-3.5 w-3.5" /> Inbox
              </Link>
            }
          />
          <div className="mt-4 divide-y divide-slate-100">
            {personalNotifications.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">No notifications yet.</p>
            ) : (
              personalNotifications.map((n) => (
                <div key={n._id} className="py-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-slate-900">{n.title}</p>
                    {!n.isRead && <span className="h-2 w-2 rounded-full bg-indigo-600" />}
                  </div>
                  <p className="mt-0.5 text-slate-500">{n.message}</p>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

