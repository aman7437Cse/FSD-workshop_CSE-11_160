import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import {
  Calendar,
  CalendarOff,
  CheckSquare,
  Eye,
  Plus,
  Settings2,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import { departmentApi } from '../../api/departmentApi';
import { employeeApi } from '../../api/employeeApi';
import { leaveApi } from '../../api/leaveApi';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { LEAVE_TYPES } from '../../utils/constants';
import { formatDate } from '../../utils/formatters';
import { Avatar } from '../../components/common/Avatar';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/EmptyState';
import { Input } from '../../components/common/Input';
import { Modal } from '../../components/common/Modal';
import { Pagination } from '../../components/common/Pagination';
import { Select } from '../../components/common/Select';
import { TableSkeleton } from '../../components/common/Skeleton';
import { LeaveDetailsModal } from '../../components/leaves/LeaveDetailsModal';

export function LeaveRequestsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === 'ADMIN';
  const isManagerOrAdmin = user?.role === 'ADMIN' || user?.role === 'MANAGER';

  const [tab, setTab] = useState('my'); // 'my' | 'all' | 'stats'
  const [myData, setMyData] = useState(null);
  const [orgData, setOrgData] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const [selectedLeave, setSelectedLeave] = useState(null);
  const [cancellingLeave, setCancellingLeave] = useState(null);
  const [cancelLoading, setCancelLoading] = useState(false);

  // Admin Policy & Balance Modals
  const [policyOpen, setPolicyOpen] = useState(false);
  const [balanceOpen, setBalanceOpen] = useState(false);

  const {
    register: regPolicy,
    handleSubmit: handlePolicySubmit,
    reset: resetPolicy,
    formState: { isSubmitting: savingPolicy },
  } = useForm();

  const {
    register: regBal,
    handleSubmit: handleBalSubmit,
    reset: resetBal,
    watch: watchBal,
    formState: { isSubmitting: savingBal },
  } = useForm();

  const selectedBalEmpId = watchBal('employeeId');

  const fetchLeaves = useCallback(async () => {
    setLoading(true);
    try {
      const [myRes, orgRes] = await Promise.all([
        leaveApi.getMy({
          status: tab === 'my' && statusFilter ? statusFilter : undefined,
          leaveType: tab === 'my' && typeFilter ? typeFilter : undefined,
          page: tab === 'my' ? currentPage : 1,
          limit: 10,
        }),
        isManagerOrAdmin
          ? leaveApi.list({
              status: tab === 'all' && statusFilter ? statusFilter : undefined,
              leaveType: tab === 'all' && typeFilter ? typeFilter : undefined,
              departmentId: tab === 'all' && deptFilter ? deptFilter : undefined,
              page: tab === 'all' ? currentPage : 1,
              limit: 10,
            })
          : Promise.resolve(null),
      ]);
      setMyData(myRes.data);
      if (orgRes) {
        setOrgData({ ...orgRes.data, meta: orgRes.meta });
      }
    } catch (err) {
      toast.error('Failed to load leaves', err.message || 'Please try again.');
    } finally {
      setLoading(false);
    }
  }, [tab, statusFilter, typeFilter, deptFilter, currentPage, isManagerOrAdmin, toast]);

  useEffect(() => {
    fetchLeaves();
  }, [fetchLeaves]);

  useEffect(() => {
    if (!isAdmin) return;
    Promise.all([departmentApi.list(), employeeApi.list({ limit: 100 })])
      .then(([dRes, eRes]) => {
        setDepartments(dRes.data || []);
        setEmployees(eRes.data || []);
      })
      .catch(() => {});
  }, [isAdmin]);

  useEffect(() => {
    if (!selectedBalEmpId) return;
    const emp = employees.find((e) => e._id === selectedBalEmpId);
    if (emp) {
      resetBal({
        employeeId: emp._id,
        casual: emp.leaveBalances?.casual ?? 7,
        sick: emp.leaveBalances?.sick ?? 10,
        earned: emp.leaveBalances?.earned ?? 15,
      });
    }
  }, [selectedBalEmpId, employees, resetBal]);

  const openPolicyModal = () => {
    const p = myData?.policy;
    resetPolicy({
      casual: p?.defaultBalances?.casual ?? 7,
      sick: p?.defaultBalances?.sick ?? 10,
      earned: p?.defaultBalances?.earned ?? 15,
      allowPastDates: p?.allowPastDates ? 'true' : 'false',
      maxPastDaysAllowed: p?.maxPastDaysAllowed ?? 0,
      excludeWeekends: p?.excludeWeekends !== false ? 'true' : 'false',
      maxConsecutiveDays: p?.maxConsecutiveDays ?? 30,
    });
    setPolicyOpen(true);
  };

  const openBalanceModal = () => {
    const first = employees[0];
    if (first) {
      resetBal({
        employeeId: first._id,
        casual: first.leaveBalances?.casual ?? 7,
        sick: first.leaveBalances?.sick ?? 10,
        earned: first.leaveBalances?.earned ?? 15,
      });
    }
    setBalanceOpen(true);
  };

  const onSavePolicy = async (values) => {
    try {
      await leaveApi.updatePolicy({
        defaultBalances: {
          casual: Number(values.casual),
          sick: Number(values.sick),
          earned: Number(values.earned),
        },
        allowPastDates: values.allowPastDates === 'true',
        maxPastDaysAllowed: Number(values.maxPastDaysAllowed),
        excludeWeekends: values.excludeWeekends === 'true',
        maxConsecutiveDays: Number(values.maxConsecutiveDays),
      });
      toast.success('Leave policy updated', 'Policy rules saved to MongoDB.');
      setPolicyOpen(false);
      fetchLeaves();
    } catch (err) {
      toast.error('Failed to update policy', err.message);
    }
  };

  const onSaveBalance = async (values) => {
    try {
      await leaveApi.updateEmployeeBalances(values.employeeId, {
        casual: Number(values.casual),
        sick: Number(values.sick),
        earned: Number(values.earned),
      });
      toast.success('Balances updated', 'Employee leave balance saved.');
      setBalanceOpen(false);
      fetchLeaves();
      employeeApi.list({ limit: 100 }).then((r) => setEmployees(r.data || []));
    } catch (err) {
      toast.error('Failed to update balance', err.message);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancellingLeave) return;
    setCancelLoading(true);
    try {
      await leaveApi.cancel(cancellingLeave._id);
      toast.success('Leave cancelled', 'Request cancelled and balance updated if applicable.');
      setCancellingLeave(null);
      fetchLeaves();
    } catch (err) {
      toast.error('Cancel failed', err.message || 'Unable to cancel request.');
    } finally {
      setCancelLoading(false);
    }
  };

  const balances = myData?.leaveBalances || { casual: 0, sick: 0, earned: 0 };
  const activeList = tab === 'my' ? myData?.items || [] : orgData?.items || [];
  const activeMeta =
    tab === 'my'
      ? myData?.meta || { page: 1, limit: 10, total: 0 }
      : orgData?.meta || { page: 1, limit: 10, total: 0 };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Leave Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            View leave balances, submit requests, inspect approval history, and coordinate time off.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/leaves/calendar">
            <Button variant="outline" size="sm" icon={Calendar}>
              Leave Calendar
            </Button>
          </Link>
          {isManagerOrAdmin && (
            <Link to="/leaves/approvals">
              <Button variant="outline" size="sm" icon={CheckSquare}>
                Pending Approvals ({orgData?.pendingCount ?? 0})
              </Button>
            </Link>
          )}
          {isAdmin && (
            <>
              <Button variant="outline" size="sm" icon={SlidersHorizontal} onClick={openBalanceModal}>
                Manage Balances
              </Button>
              <Button variant="outline" size="sm" icon={Settings2} onClick={openPolicyModal}>
                Leave Policy
              </Button>
            </>
          )}
          <Link to="/leaves/apply">
            <Button size="sm" icon={Plus}>
              Apply for Leave
            </Button>
          </Link>
        </div>
      </div>

      {/* Balance Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-xs font-medium text-slate-500">Casual Leave Balance</p>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {balances.casual ?? 0}{' '}
            <span className="text-sm font-normal text-slate-400">days available</span>
          </p>
          <p className="mt-2 text-xs text-slate-500">Short-notice personal time off</p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-slate-500">Sick Leave Balance</p>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {balances.sick ?? 0}{' '}
            <span className="text-sm font-normal text-slate-400">days available</span>
          </p>
          <p className="mt-2 text-xs text-slate-500">Medical &amp; health recovery</p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-slate-500">Earned Leave Balance</p>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {balances.earned ?? 0}{' '}
            <span className="text-sm font-normal text-slate-400">days available</span>
          </p>
          <p className="mt-2 text-xs text-slate-500">Planned annual vacation allowance</p>
        </Card>
      </div>

      {/* Navigation Tabs */}
      {isManagerOrAdmin && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setTab('my');
              setCurrentPage(1);
            }}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'my'
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            My Leave Requests
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('all');
              setCurrentPage(1);
            }}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'all'
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {isAdmin ? 'All Leave Applications' : 'Team Leave Requests'}
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setTab('stats')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                tab === 'stats'
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              Department Statistics
            </button>
          )}
        </div>
      )}

      {/* Department-Wise Leave Statistics Tab (Admin) */}
      {tab === 'stats' && isAdmin ? (
        <Card padding="p-0" className="overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4">
            <CardHeader
              title="Department-Wise Leave Statistics"
              subtitle="Live request counts and approved leave days across business units"
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Department</th>
                  <th className="px-4 py-3">Total Requests</th>
                  <th className="px-4 py-3">Pending</th>
                  <th className="px-4 py-3">Approved</th>
                  <th className="px-4 py-3">Rejected</th>
                  <th className="px-5 py-3 text-right">Approved Days</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {(orgData?.departmentStats || []).map((st) => (
                  <tr key={st.departmentId} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      {st.name} <span className="font-mono text-slate-400">({st.code})</span>
                    </td>
                    <td className="px-4 py-3.5 tabular-nums">{st.totalRequests}</td>
                    <td className="px-4 py-3.5 text-amber-700 font-medium tabular-nums">{st.pending}</td>
                    <td className="px-4 py-3.5 text-emerald-700 font-medium tabular-nums">{st.approved}</td>
                    <td className="px-4 py-3.5 text-rose-600 tabular-nums">{st.rejected}</td>
                    <td className="px-5 py-3.5 text-right font-bold text-slate-900 tabular-nums">
                      {st.approvedDays}d
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        /* Requests Table */
        <Card padding="p-0" className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
            <h2 className="text-sm font-semibold text-slate-900">
              {tab === 'my'
                ? 'My Leave History'
                : isAdmin
                  ? 'All Leave Applications'
                  : 'Team Leave Requests'}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              {tab === 'all' && isAdmin && (
                <select
                  value={deptFilter}
                  onChange={(e) => {
                    setDeptFilter(e.target.value);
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
              <select
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Filter leave type"
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
              >
                <option value="">All Leave Types</option>
                {LEAVE_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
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
                <option value="PENDING">Pending</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>
          </div>

          {loading ? (
            <TableSkeleton rows={6} cols={6} />
          ) : activeList.length === 0 ? (
            <EmptyState
              icon={CalendarOff}
              title="No leave requests found"
              description="Submit a new leave request or adjust your filter selection."
              action={
                <Link to="/leaves/apply">
                  <Button size="sm">Apply for Leave</Button>
                </Link>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    {tab === 'all' && <th className="px-5 py-3">Employee</th>}
                    <th className="px-5 py-3">Leave Type</th>
                    <th className="px-4 py-3">Dates</th>
                    <th className="px-4 py-3">Days</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {activeList.map((lv) => {
                    const emp = typeof lv.employeeId === 'object' ? lv.employeeId : null;
                    const canCancel =
                      lv.status === 'PENDING' || (isAdmin && lv.status === 'APPROVED');
                    return (
                      <tr key={lv._id} className="hover:bg-slate-50/70">
                        {tab === 'all' && (
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-2.5">
                              <Avatar
                                firstName={emp?.firstName}
                                lastName={emp?.lastName}
                                src={emp?.profileImage}
                                size="xs"
                              />
                              <div>
                                <p className="text-xs font-semibold text-slate-900">
                                  {emp ? `${emp.firstName} ${emp.lastName}` : '—'}
                                </p>
                                <p className="text-[11px] text-slate-400">
                                  {emp?.departmentId?.name || emp?.employeeCode || ''}
                                </p>
                              </div>
                            </div>
                          </td>
                        )}
                        <td className="px-5 py-3.5 text-xs font-semibold text-slate-800">
                          {lv.leaveType}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-600 tabular-nums">
                          {formatDate(lv.startDate)} – {formatDate(lv.endDate)}
                        </td>
                        <td className="px-4 py-3.5 text-xs font-semibold text-slate-900 tabular-nums">
                          {lv.totalDays}d
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-600 max-w-xs truncate">
                          {lv.reason}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge status={lv.status} />
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setSelectedLeave(lv)}
                              title="View details & approval history"
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            {canCancel && (
                              <button
                                type="button"
                                onClick={() => setCancellingLeave(lv)}
                                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Cancel
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <Pagination
            currentPage={activeMeta.page}
            totalItems={activeMeta.total}
            pageSize={activeMeta.limit || 10}
            onPageChange={setCurrentPage}
          />
        </Card>
      )}

      {/* Leave Details Modal */}
      <LeaveDetailsModal
        leave={selectedLeave}
        isOpen={Boolean(selectedLeave)}
        onClose={() => setSelectedLeave(null)}
      />

      {/* Cancel Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(cancellingLeave)}
        onClose={() => setCancellingLeave(null)}
        onConfirm={handleConfirmCancel}
        loading={cancelLoading}
        title="Cancel Leave Request"
        message={
          cancellingLeave?.status === 'APPROVED'
            ? 'Cancelling an approved leave will refund the deducted leave balance and clear auto-generated ON_LEAVE attendance records.'
            : 'Are you sure you want to withdraw this pending leave request?'
        }
        confirmLabel="Confirm Cancel"
      />

      {/* Admin Leave Policy Modal */}
      {isAdmin && (
        <Modal
          isOpen={policyOpen}
          onClose={() => setPolicyOpen(false)}
          title="Configure Leave Policy"
          subtitle="Set organization-wide date rules and default leave quotas"
        >
          <form onSubmit={handlePolicySubmit(onSavePolicy)} className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <Input label="Default Casual" type="number" required {...regPolicy('casual')} />
              <Input label="Default Sick" type="number" required {...regPolicy('sick')} />
              <Input label="Default Earned" type="number" required {...regPolicy('earned')} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Allow Past Dates"
                options={[
                  { value: 'false', label: 'Disabled (Future/Today Only)' },
                  { value: 'true', label: 'Allowed (Limited Days)' },
                ]}
                {...regPolicy('allowPastDates')}
              />
              <Input
                label="Max Backdated Days"
                type="number"
                {...regPolicy('maxPastDaysAllowed')}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Exclude Weekends"
                options={[
                  { value: 'true', label: 'Yes (Mon–Fri working days)' },
                  { value: 'false', label: 'No (Include Sat/Sun)' },
                ]}
                {...regPolicy('excludeWeekends')}
              />
              <Input
                label="Max Consecutive Days"
                type="number"
                {...regPolicy('maxConsecutiveDays')}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setPolicyOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={savingPolicy}>
                Save Policy
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Admin Manage Employee Balances Modal */}
      {isAdmin && (
        <Modal
          isOpen={balanceOpen}
          onClose={() => setBalanceOpen(false)}
          title="Manage Employee Leave Balances"
          subtitle="Adjust remaining Casual, Sick, and Earned leave days"
          size="sm"
        >
          <form onSubmit={handleBalSubmit(onSaveBalance)} className="space-y-4">
            <Select
              label="Employee"
              required
              options={employees.map((e) => ({
                value: e._id,
                label: `${e.firstName} ${e.lastName} (${e.employeeCode})`,
              }))}
              {...regBal('employeeId', { required: true })}
            />
            <div className="grid grid-cols-3 gap-3">
              <Input label="Casual" type="number" required {...regBal('casual', { min: 0 })} />
              <Input label="Sick" type="number" required {...regBal('sick', { min: 0 })} />
              <Input label="Earned" type="number" required {...regBal('earned', { min: 0 })} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setBalanceOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={savingBal}>
                Update Balances
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
