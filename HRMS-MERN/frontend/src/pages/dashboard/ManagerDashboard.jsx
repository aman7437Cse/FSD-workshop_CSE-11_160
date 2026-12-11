import { Link } from 'react-router-dom';
import {
  Activity,
  Calendar,
  CalendarClock,
  Check,
  UserCheck,
  Users,
  UserX,
  X,
} from 'lucide-react';
import { leaveApi } from '../../api/leaveApi';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/formatters';
import { Avatar } from '../../components/common/Avatar';
import { Badge } from '../../components/common/Badge';
import { Card, CardHeader } from '../../components/common/Card';
import { StatCard } from '../../components/common/StatCard';
import { AttendanceOverviewChart } from '../../components/charts/AttendanceOverviewChart';
import { LeaveStatsChart } from '../../components/charts/LeaveStatsChart';

export function ManagerDashboard({ data, onRefresh }) {
  const { user } = useAuth();
  const { toast } = useToast();

  const {
    kpis,
    charts,
    teamRosterToday = [],
    pendingApprovals = [],
    teamLeaveCalendar = [],
    recentTeamActivities = [],
  } = data;

  const handleReview = async (leaveId, decision, empName) => {
    try {
      await leaveApi.updateStatus(leaveId, {
        status: decision,
        reviewComment:
          decision === 'APPROVED'
            ? 'Approved by Manager'
            : 'Declined by Manager',
      });
      toast.success(
        decision === 'APPROVED' ? 'Leave approved' : 'Leave declined',
        `${empName}'s request has been updated.`
      );
      onRefresh?.();
    } catch (err) {
      toast.error('Review failed', err.message || 'Unable to review leave.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          Team Workspace, {user?.firstName}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Real-time attendance, pending leave approvals, and schedule overview for your assigned direct reports.
        </p>
      </div>

      {/* Team KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Assigned Team Members"
          value={kpis.totalTeamMembers}
          subtitle="Direct reports"
          icon={Users}
          accent="indigo"
        />
        <StatCard
          title="Team Present Today"
          value={kpis.teamPresentToday}
          subtitle="Checked in today (IST)"
          icon={UserCheck}
          accent="emerald"
        />
        <StatCard
          title="Absent / On Leave"
          value={kpis.teamAbsentOrUnmarked}
          subtitle="Not checked in today"
          icon={UserX}
          accent="rose"
        />
        <StatCard
          title="Pending Leave Approvals"
          value={kpis.pendingLeaveApprovals}
          subtitle="Awaiting your review"
          icon={CalendarClock}
          accent="amber"
        />
      </div>

      {/* Team Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader title="Team Attendance (Last 7 Days)" subtitle="Daily direct-report attendance" />
          <div className="mt-4">
            <AttendanceOverviewChart data={charts.teamAttendanceTrends} />
          </div>
        </Card>
        <Card className="lg:col-span-5">
          <CardHeader title="Team Leave Breakdown" subtitle="Requests by category and status" />
          <div className="mt-4">
            <LeaveStatsChart data={charts.teamLeaveStatistics} />
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Pending Team Approvals */}
        <Card className="lg:col-span-6">
          <CardHeader
            title="Pending Team Leave Approvals"
            subtitle="Approve or reject requests from your direct reports"
            action={
              <Link to="/leaves/approvals" className="text-xs font-medium text-indigo-600">
                Full Queue
              </Link>
            }
          />
          <div className="mt-4 divide-y divide-slate-100">
            {pendingApprovals.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">No pending team leave requests.</p>
            ) : (
              pendingApprovals.map((lv) => {
                const emp = lv.employeeId;
                const fullName = emp ? `${emp.firstName} ${emp.lastName}` : 'Teammate';
                return (
                  <div key={lv._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar firstName={emp?.firstName} lastName={emp?.lastName} size="sm" />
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
                        onClick={() => handleReview(lv._id, 'APPROVED', fullName)}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                      >
                        <Check className="h-3.5 w-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReview(lv._id, 'REJECTED', fullName)}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
                      >
                        <X className="h-3.5 w-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Card>

        {/* Team Attendance Today */}
        <Card className="lg:col-span-6">
          <CardHeader
            title="Team Attendance Today"
            subtitle="Live check-in status of your direct reports"
            action={
              <Link to="/attendance" className="text-xs font-medium text-indigo-600">
                Roster
              </Link>
            }
          />
          <div className="mt-4 divide-y divide-slate-100">
            {teamRosterToday.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">No assigned direct reports.</p>
            ) : (
              teamRosterToday.map(({ employee, attendance }) => (
                <div key={employee._id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar
                      firstName={employee.firstName}
                      lastName={employee.lastName}
                      src={employee.profileImage}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <Link
                        to={`/employees/${employee._id}`}
                        className="block truncate text-sm font-medium text-slate-900 hover:text-indigo-600"
                      >
                        {employee.firstName} {employee.lastName}
                      </Link>
                      <p className="truncate text-xs text-slate-500">{employee.designation}</p>
                    </div>
                  </div>
                  {attendance ? (
                    <Badge status={attendance.status} />
                  ) : (
                    <Badge label="Not Checked In" variant="neutral" />
                  )}
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Team Leave Calendar Preview */}
        <Card className="lg:col-span-6">
          <CardHeader
            title="Team Leave Calendar (This Month)"
            subtitle="Approved & pending team time off"
            action={
              <Link to="/leaves/calendar" className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600">
                <Calendar className="h-3.5 w-3.5" /> Full Calendar
              </Link>
            }
          />
          <div className="mt-4 divide-y divide-slate-100">
            {teamLeaveCalendar.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">No scheduled team leaves this month.</p>
            ) : (
              teamLeaveCalendar.map((lv) => (
                <div key={lv._id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {lv.employeeId ? `${lv.employeeId.firstName} ${lv.employeeId.lastName}` : 'Teammate'}
                    </p>
                    <p className="text-slate-500">
                      {formatDate(lv.startDate)} – {formatDate(lv.endDate)} ({lv.leaveType})
                    </p>
                  </div>
                  <Badge status={lv.status} />
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Recent Team Activities */}
        <Card className="lg:col-span-6">
          <CardHeader
            title="Recent Team Activities"
            subtitle="Latest team leave submissions and updates"
            action={<Activity className="h-4 w-4 text-slate-400" />}
          />
          <div className="mt-4 space-y-3">
            {recentTeamActivities.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">No recent team activities.</p>
            ) : (
              recentTeamActivities.map((act) => (
                <div key={act._id} className="flex items-start gap-3">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-indigo-500" />
                  <div className="text-xs">
                    <p className="text-slate-700">
                      <strong className="text-slate-900">{act.actor}</strong> {act.action}
                    </p>
                    <p className="text-[11px] text-slate-400">{formatDate(act.timestamp)}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

