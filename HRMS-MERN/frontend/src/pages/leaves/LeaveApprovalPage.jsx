import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check, CheckCircle2, Eye, X } from 'lucide-react';
import { leaveApi } from '../../api/leaveApi';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/formatters';
import { Avatar } from '../../components/common/Avatar';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { EmptyState } from '../../components/common/EmptyState';
import { Modal } from '../../components/common/Modal';
import { TableSkeleton } from '../../components/common/Skeleton';
import { Textarea } from '../../components/common/Textarea';
import { LeaveDetailsModal } from '../../components/leaves/LeaveDetailsModal';

export function LeaveApprovalPage() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [allLeaves, setAllLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reviewModal, setReviewModal] = useState(null); // { leave, decision }
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [viewingLeave, setViewingLeave] = useState(null);

  const loadLeaves = useCallback(async () => {
    setLoading(true);
    try {
      const res = await leaveApi.list({ limit: 50 });
      setAllLeaves(res.data?.items || []);
    } catch (err) {
      toast.error('Failed to load approval queue', err.message || 'Please try again.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadLeaves();
  }, [loadLeaves]);

  const pendingLeaves = useMemo(
    () => allLeaves.filter((l) => l.status === 'PENDING'),
    [allLeaves]
  );

  const reviewedLeaves = useMemo(
    () => allLeaves.filter((l) => l.status === 'APPROVED' || l.status === 'REJECTED'),
    [allLeaves]
  );

  const openDecisionModal = (leave, decision) => {
    setComment('');
    setReviewModal({ leave, decision });
  };

  const submitDecision = async (e) => {
    e.preventDefault();
    if (!reviewModal) return;
    const { leave, decision } = reviewModal;
    if (decision === 'REJECTED' && comment.trim().length < 3) {
      toast.error('Remarks required', 'Please enter rejection remarks before confirming.');
      return;
    }

    setSubmitting(true);
    try {
      await leaveApi.updateStatus(leave._id, {
        status: decision,
        reviewComment: comment.trim(),
      });
      const emp = leave.employeeId;
      toast.success(
        decision === 'APPROVED' ? 'Leave approved' : 'Leave rejected',
        `${emp ? `${emp.firstName} ${emp.lastName}` : 'Employee'} has been notified.`
      );
      setReviewModal(null);
      loadLeaves();
    } catch (err) {
      toast.error('Action failed', err.message || 'Unable to update leave status.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link to="/leaves">
            <Button variant="outline" size="sm" icon={ArrowLeft}>
              Leave Dashboard
            </Button>
          </Link>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Pending Approvals
            </h1>
            <p className="text-xs text-slate-500">
              Review team leave requests, inspect balances, and record approval or rejection remarks.
            </p>
          </div>
        </div>
      </div>

      {/* Pending Queue */}
      <Card padding="p-0" className="overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <CardHeader
            title={`Pending Requests (${pendingLeaves.length})`}
            subtitle="Requests awaiting manager or HR decision"
          />
        </div>

        {loading ? (
          <TableSkeleton rows={4} cols={5} />
        ) : pendingLeaves.length === 0 ? (
          <EmptyState
            icon={CheckCircle2}
            title="Approval queue is clear"
            description="There are no pending leave requests waiting for review."
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {pendingLeaves.map((lv) => {
              const emp = lv.employeeId;
              const isSelf = emp?._id === user?.employeeId;
              const balanceKey = lv.leaveType.toLowerCase();
              const remaining = `${emp?.leaveBalances?.[balanceKey] ?? 0}d`;

              return (
                <div
                  key={lv._id}
                  className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-50/70"
                >
                  <div className="flex items-start gap-3.5">
                    <Avatar
                      firstName={emp?.firstName}
                      lastName={emp?.lastName}
                      src={emp?.profileImage}
                      size="md"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900">
                          {emp ? `${emp.firstName} ${emp.lastName}` : 'Employee'}
                        </p>
                        <Badge label={lv.leaveType} variant="info" showDot={false} />
                        <span className="text-xs text-slate-400">
                          {emp?.departmentId?.name || ''}
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-medium text-slate-700">
                        {formatDate(lv.startDate)} – {formatDate(lv.endDate)} ({lv.totalDays}{' '}
                        {lv.totalDays === 1 ? 'day' : 'days'}) · Available balance:{' '}
                        <span className="font-semibold text-slate-900">{remaining}</span>
                      </p>
                      <p className="mt-1 text-xs text-slate-500">&ldquo;{lv.reason}&rdquo;</p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={Eye}
                      onClick={() => setViewingLeave(lv)}
                    >
                      Details
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isSelf}
                      className="border-rose-200 text-rose-700 hover:bg-rose-50"
                      icon={X}
                      onClick={() => openDecisionModal(lv, 'REJECTED')}
                    >
                      Reject
                    </Button>
                    <Button
                      size="sm"
                      disabled={isSelf}
                      icon={Check}
                      onClick={() => openDecisionModal(lv, 'APPROVED')}
                    >
                      Approve
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Recent Decisions */}
      <Card padding="p-0" className="overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <CardHeader title="Recent Decisions" subtitle="Audit trail of reviewed leave requests" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Employee</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Period</th>
                <th className="px-4 py-3">Decision</th>
                <th className="px-4 py-3">Remarks</th>
                <th className="px-5 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {reviewedLeaves.map((lv) => {
                const emp = lv.employeeId;
                return (
                  <tr key={lv._id}>
                    <td className="px-5 py-3 text-xs font-semibold text-slate-900">
                      {emp ? `${emp.firstName} ${emp.lastName}` : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{lv.leaveType}</td>
                    <td className="px-4 py-3 text-xs text-slate-600 tabular-nums">
                      {formatDate(lv.startDate)} – {formatDate(lv.endDate)} ({lv.totalDays}d)
                    </td>
                    <td className="px-4 py-3">
                      <Badge status={lv.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 max-w-xs truncate">
                      {lv.reviewComment || '—'}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setViewingLeave(lv)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                        title="Inspect approval history"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        isOpen={Boolean(reviewModal)}
        onClose={() => setReviewModal(null)}
        title={
          reviewModal?.decision === 'APPROVED' ? 'Approve Leave Request' : 'Reject Leave Request'
        }
        subtitle="Provide optional approval notes or mandatory rejection remarks"
      >
        <form onSubmit={submitDecision} className="space-y-4">
          <Textarea
            label="Review Remarks"
            required={reviewModal?.decision === 'REJECTED'}
            placeholder={
              reviewModal?.decision === 'APPROVED'
                ? 'Optional approval note...'
                : 'Explain why this leave request is rejected...'
            }
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
          <div className="flex justify-end gap-2.5">
            <Button variant="outline" onClick={() => setReviewModal(null)} disabled={submitting}>
              Cancel
            </Button>
            <Button
              type="submit"
              loading={submitting}
              variant={reviewModal?.decision === 'APPROVED' ? 'primary' : 'danger'}
            >
              {reviewModal?.decision === 'APPROVED' ? 'Confirm Approval' : 'Confirm Rejection'}
            </Button>
          </div>
        </form>
      </Modal>

      <LeaveDetailsModal
        leave={viewingLeave}
        isOpen={Boolean(viewingLeave)}
        onClose={() => setViewingLeave(null)}
      />
    </div>
  );
}
