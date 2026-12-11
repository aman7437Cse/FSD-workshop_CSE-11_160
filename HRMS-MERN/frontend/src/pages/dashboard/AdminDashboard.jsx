import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import {
  Activity,
  ArrowRight,
  Cake,
  CalendarClock,
  Check,
  Megaphone,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  Wallet,
  X,
} from 'lucide-react';
import { leaveApi } from '../../api/leaveApi';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { Avatar } from '../../components/common/Avatar';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { Modal } from '../../components/common/Modal';
import { StatCard } from '../../components/common/StatCard';
import { Textarea } from '../../components/common/Textarea';
import { AttendanceOverviewChart } from '../../components/charts/AttendanceOverviewChart';
import { DepartmentDistributionChart } from '../../components/charts/DepartmentDistributionChart';
import { LeaveStatsChart } from '../../components/charts/LeaveStatsChart';
import { MonthlyEmployeeStatsChart } from '../../components/charts/MonthlyEmployeeStatsChart';
import { PayrollOverviewChart } from '../../components/charts/PayrollOverviewChart';

export function AdminDashboard({ data, onRefresh }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const { postAnnouncement } = useNotifications();
  const [announceOpen, setAnnounceOpen] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm();

  const { kpis, charts, pendingApprovals, recentlyAddedEmployees, upcomingBirthdays, recentActivities } = data;
  const paySummary = kpis.monthlyPayrollSummary || {};

  const handleQuickReview = async (leaveId, decision, empName) => {
    try {
      await leaveApi.updateStatus(leaveId, {
        status: decision,
        reviewComment:
          decision === 'APPROVED'
            ? 'Approved from Admin Dashboard'
            : 'Declined from Admin Dashboard',
      });
      toast.success(
        decision === 'APPROVED' ? 'Leave approved' : 'Leave declined',
        `${empName}'s leave request updated.`
      );
      onRefresh?.();
    } catch (err) {
      toast.error('Action failed', err.message || 'Unable to update leave.');
    }
  };

  const onSubmitAnnouncement = async (values) => {
    try {
      const res = await postAnnouncement(values);
      toast.success('Announcement broadcasted', `Delivered to ${res.count} active user(s).`);
      reset();
      setAnnounceOpen(false);
    } catch (err) {
      toast.error('Failed to broadcast', err.message);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Executive HR Overview, {user?.firstName}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Live organization metrics aggregated from MongoDB across employees, attendance, leaves, and payroll.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="outline" size="sm" icon={Megaphone} onClick={() => setAnnounceOpen(true)}>
            HR Announcement
          </Button>
          <Button size="sm" icon={UserPlus} onClick={() => navigate('/employees/new')}>
            Add Employee
          </Button>
        </div>
      </div>

      {/* Top KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          title="Total Employees"
          value={kpis.totalEmployees}
          subtitle={`${kpis.activeEmployees} active across ${kpis.departmentCount} depts`}
          icon={Users}
          accent="indigo"
          onClick={() => navigate('/employees')}
        />
        <StatCard
          title="Present Today"
          value={kpis.presentToday}
          subtitle="Checked in (IST today)"
          icon={UserCheck}
          accent="emerald"
          onClick={() => navigate('/attendance')}
        />
        <StatCard
          title="Absent / On Leave"
          value={kpis.absentToday}
          subtitle="Unmarked or approved leave"
          icon={UserX}
          accent="rose"
          onClick={() => navigate('/attendance')}
        />
        <StatCard
          title="Pending Leaves"
          value={kpis.pendingLeaveRequests}
          subtitle="Awaiting approval"
          icon={CalendarClock}
          accent="amber"
          onClick={() => navigate('/leaves/approvals')}
        />
        <StatCard
          title={`Payroll (${paySummary.period || 'Latest'})`}
          value={formatCurrency(paySummary.net || 0)}
          subtitle={`Gross ${formatCurrency(paySummary.gross || 0)} · ${paySummary.count || 0} slips`}
          icon={Wallet}
          accent="navy"
          onClick={() => navigate('/payroll')}
        />
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader
            title="Attendance Trends (Last 7 Days)"
            subtitle="Daily check-in status across the organization"
            action={
              <Link to="/attendance" className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600">
                Details <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="mt-4">
            <AttendanceOverviewChart data={charts.attendanceTrends} />
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader
            title="Department Distribution"
            subtitle="Active headcount allocation across business units"
            action={
              <Link to="/departments" className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600">
                Manage <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="mt-4">
            <DepartmentDistributionChart data={charts.departmentDistribution} />
          </div>
        </Card>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-4">
          <CardHeader
            title="Monthly Payroll Expenses"
            subtitle="Net disbursements vs deductions"
          />
          <div className="mt-4">
            <PayrollOverviewChart data={charts.monthlyPayrollExpenses} />
          </div>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader
            title="Employee Growth & Joining Trends"
            subtitle="Cumulative headcount & monthly hires"
          />
          <div className="mt-4">
            <MonthlyEmployeeStatsChart data={charts.employeeGrowth} />
          </div>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader
            title="Leave Statistics"
            subtitle="Requests grouped by type and decision"
          />
          <div className="mt-4">
            <LeaveStatsChart data={charts.leaveStatistics} />
          </div>
        </Card>
      </div>

      {/* Operational Lists */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Pending Approvals */}
        <Card className="lg:col-span-6">
          <CardHeader
            title="Pending Leave Approvals"
            subtitle="Approve or decline requests directly"
            action={
              <Link to="/leaves/approvals" className="text-xs font-medium text-indigo-600">
                Queue ({kpis.pendingLeaveRequests})
              </Link>
            }
          />
          <div className="mt-4 divide-y divide-slate-100">
            {pendingApprovals.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">All leave requests are reviewed.</p>
            ) : (
              pendingApprovals.map((lv) => {
                const emp = lv.employeeId;
                const fullName = emp ? `${emp.firstName} ${emp.lastName}` : 'Employee';
                return (
                  <div key={lv._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar firstName={emp?.firstName} lastName={emp?.lastName} src={emp?.profileImage} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">{fullName}</p>
                        <p className="truncate text-xs text-slate-500">
                          {lv.leaveType} · {lv.totalDays}d ({formatDate(lv.startDate)} – {formatDate(lv.endDate)})
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleQuickReview(lv._id, 'APPROVED', fullName)}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                      >
                        <Check className="h-3.5 w-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickReview(lv._id, 'REJECTED', fullName)}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
                      >
                        <X className="h-3.5 w-3.5" /> Decline
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Card>

        {/* Recent Activities */}
        <Card className="lg:col-span-6">
          <CardHeader
            title="Recent Organization Activities"
            subtitle="Latest check-ins and leave updates from MongoDB"
            action={<Activity className="h-4 w-4 text-slate-400" />}
          />
          <div className="mt-4 space-y-3.5">
            {recentActivities.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">No recent activities recorded.</p>
            ) : (
              recentActivities.map((act) => (
                <div key={act._id} className="flex items-start gap-3">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-indigo-500" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs leading-relaxed text-slate-700">
                      <span className="font-semibold text-slate-900">{act.actor}</span> {act.action}
                    </p>
                    <p className="text-[11px] text-slate-400">{formatDate(act.timestamp)}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Recently Added Employees */}
        <Card className="lg:col-span-6">
          <CardHeader
            title="Recently Joined Employees"
            subtitle="Newest team members across departments"
            action={
              <Link to="/employees" className="text-xs font-medium text-indigo-600">
                Directory
              </Link>
            }
          />
          <div className="mt-4 divide-y divide-slate-100">
            {recentlyAddedEmployees.map((emp) => (
              <Link
                key={emp._id}
                to={`/employees/${emp._id}`}
                className="flex items-center justify-between gap-3 py-2.5 rounded-lg px-2 -mx-2 hover:bg-slate-50/80"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar firstName={emp.firstName} lastName={emp.lastName} src={emp.profileImage} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {emp.firstName} {emp.lastName}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {emp.designation} · {emp.departmentId?.name || 'Unassigned'}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <Badge status={emp.status} />
                  <p className="mt-1 text-[11px] text-slate-400">{formatDate(emp.joiningDate)}</p>
                </div>
              </Link>
            ))}
          </div>
        </Card>

        {/* Upcoming Birthdays */}
        <Card className="lg:col-span-6">
          <CardHeader
            title="Upcoming Birthdays"
            subtitle="Teammate celebrations this month & next"
            action={<Cake className="h-4 w-4 text-indigo-500" />}
          />
          <div className="mt-4 divide-y divide-slate-100">
            {upcomingBirthdays.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">No upcoming birthdays in this window.</p>
            ) : (
              upcomingBirthdays.map((emp) => (
                <div key={emp._id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar firstName={emp.firstName} lastName={emp.lastName} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {emp.firstName} {emp.lastName}
                      </p>
                      <p className="truncate text-xs text-slate-500">{emp.designation}</p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full border border-indigo-100 bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                    {formatDate(emp.dateOfBirth, { month: 'short', day: 'numeric' })}
                  </span>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* HR Announcement Modal */}
      <Modal
        isOpen={announceOpen}
        onClose={() => setAnnounceOpen(false)}
        title="Broadcast HR Announcement"
        subtitle="Creates a persistent notification and delivers it in real time via Socket.IO"
      >
        <form onSubmit={handleSubmit(onSubmitAnnouncement)} className="space-y-4">
          <Input
            label="Announcement Title"
            required
            placeholder="e.g. Year-End Office Schedule"
            error={errors.title?.message}
            {...register('title', { required: 'Title is required', minLength: { value: 3, message: 'Min 3 chars' } })}
          />
          <Textarea
            label="Message"
            required
            rows={4}
            placeholder="Write the announcement details for all employees..."
            error={errors.message?.message}
            {...register('message', { required: 'Message is required', minLength: { value: 5, message: 'Min 5 chars' } })}
          />
          <div className="flex justify-end gap-2.5">
            <Button variant="outline" onClick={() => setAnnounceOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" icon={Megaphone} loading={isSubmitting}>
              Broadcast to All
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

