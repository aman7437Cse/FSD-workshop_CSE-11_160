import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Clock, UserCheck } from 'lucide-react';
import { leaveApi } from '../../api/leaveApi';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/formatters';
import { Avatar } from '../../components/common/Avatar';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { EmptyState } from '../../components/common/EmptyState';

export function LeaveDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [leave, setLeave] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setLoading(true);
    leaveApi
      .getById(id)
      .then((res) => setLeave(res.data))
      .catch((err) => {
        setErrorMsg(err.message || 'Unable to load leave details.');
        toast.error('Error', err.message || 'Access denied or leave not found.');
      })
      .finally(() => setLoading(false));
  }, [id, toast]);

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-5 animate-pulse">
        <div className="h-9 w-36 rounded-lg bg-slate-200" />
        <div className="h-64 rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (errorMsg || !leave) {
    return (
      <Card>
        <EmptyState
          title="Unable to view leave request"
          description={errorMsg || 'Leave record not found.'}
          action={
            <Button variant="outline" onClick={() => navigate('/leaves')}>
              Back to Leaves
            </Button>
          }
        />
      </Card>
    );
  }

  const emp = leave.employeeId;
  const reviewer = leave.reviewedBy;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <Button variant="outline" size="sm" icon={ArrowLeft} onClick={() => navigate('/leaves')}>
          Leave Dashboard
        </Button>
        <Badge status={leave.status} />
      </div>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="flex items-center gap-3.5">
            <Avatar
              firstName={emp?.firstName}
              lastName={emp?.lastName}
              src={emp?.profileImage}
              size="lg"
            />
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                {emp ? `${emp.firstName} ${emp.lastName}` : 'Employee'}
              </h1>
              <p className="text-xs text-slate-500">
                {emp?.employeeCode} · {emp?.designation} · {emp?.departmentId?.name || ''}
              </p>
            </div>
          </div>
          <div className="rounded-lg border border-indigo-100 bg-indigo-50 px-3.5 py-2 text-right">
            <p className="text-[11px] font-medium text-indigo-700">{leave.leaveType} LEAVE</p>
            <p className="text-base font-bold text-indigo-950 tabular-nums">
              {leave.totalDays} day(s)
            </p>
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
          <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-3.5">
            <dt className="flex items-center gap-1.5 text-slate-500">
              <Calendar className="h-3.5 w-3.5" /> Leave Period
            </dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900">
              {formatDate(leave.startDate)} – {formatDate(leave.endDate)}
            </dd>
          </div>
          <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-3.5">
            <dt className="flex items-center gap-1.5 text-slate-500">
              <Clock className="h-3.5 w-3.5" /> Balance Status
            </dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900">
              {leave.balanceDeducted ? 'Deducted from leave balance' : 'Not deducted'}
            </dd>
          </div>
        </dl>

        <div className="mt-5 text-xs">
          <p className="font-semibold text-slate-700">Employee Reason</p>
          <p className="mt-1.5 rounded-lg border border-slate-100 bg-slate-50/60 p-3.5 text-sm text-slate-700">
            {leave.reason}
          </p>
        </div>

        {leave.reviewComment && (
          <div className="mt-4 text-xs">
            <p className="flex items-center gap-1.5 font-semibold text-slate-700">
              <UserCheck className="h-3.5 w-3.5 text-indigo-600" />
              Reviewer Remarks {reviewer ? `(${reviewer.firstName} ${reviewer.lastName})` : ''}
            </p>
            <p className="mt-1.5 rounded-lg border border-indigo-100 bg-indigo-50/40 p-3.5 text-sm text-slate-800">
              {leave.reviewComment}
            </p>
          </div>
        )}
      </Card>

      <Card>
        <CardHeader title="Approval History" subtitle="Chronological audit trail of actions" />
        <div className="mt-4 space-y-4 border-l-2 border-slate-200 pl-4">
          {(leave.history || []).map((h, idx) => (
            <div key={idx} className="relative text-xs">
              <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-indigo-600" />
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">
                  {h.status} · {h.actionByName}{' '}
                  <span className="font-normal text-slate-400">({h.role})</span>
                </span>
                <span className="text-slate-400">{formatDate(h.timestamp)}</span>
              </div>
              {h.comment && <p className="mt-1 text-slate-600">{h.comment}</p>}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

