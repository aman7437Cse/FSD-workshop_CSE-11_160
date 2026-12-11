import { Link } from 'react-router-dom';
import { Calendar, Clock, ExternalLink, UserCheck } from 'lucide-react';
import { formatDate } from '../../utils/formatters';
import { Avatar } from '../common/Avatar';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';

export function LeaveDetailsModal({ leave, isOpen, onClose }) {
  if (!leave) return null;
  const emp = typeof leave.employeeId === 'object' ? leave.employeeId : null;
  const reviewer = typeof leave.reviewedBy === 'object' ? leave.reviewedBy : null;
  const history = leave.history || [];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Leave Request Details"
      subtitle={`${leave.leaveType} Leave · ${leave.totalDays} working day(s)`}
      size="md"
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex items-center gap-3">
            <Avatar
              firstName={emp?.firstName}
              lastName={emp?.lastName}
              src={emp?.profileImage}
              size="md"
            />
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {emp ? `${emp.firstName} ${emp.lastName}` : 'Employee'}
              </p>
              <p className="text-xs text-slate-500">
                {emp?.employeeCode} · {emp?.departmentId?.name || emp?.designation || ''}
              </p>
            </div>
          </div>
          <Badge status={leave.status} />
        </div>

        <dl className="grid grid-cols-2 gap-4 text-xs">
          <div className="rounded-lg border border-slate-100 p-3">
            <dt className="flex items-center gap-1.5 text-slate-400">
              <Calendar className="h-3.5 w-3.5" /> Date Range
            </dt>
            <dd className="mt-1 font-semibold text-slate-900">
              {formatDate(leave.startDate)} – {formatDate(leave.endDate)}
            </dd>
          </div>
          <div className="rounded-lg border border-slate-100 p-3">
            <dt className="flex items-center gap-1.5 text-slate-400">
              <Clock className="h-3.5 w-3.5" /> Duration &amp; Balance
            </dt>
            <dd className="mt-1 font-semibold text-slate-900">
              {leave.totalDays} day(s) · {leave.balanceDeducted ? 'Deducted' : 'Not deducted'}
            </dd>
          </div>
        </dl>

        <div className="text-xs">
          <p className="font-semibold text-slate-700">Reason</p>
          <p className="mt-1 rounded-lg border border-slate-100 bg-slate-50/60 p-3 text-slate-600 leading-relaxed">
            {leave.reason}
          </p>
        </div>

        {leave.reviewComment && (
          <div className="text-xs">
            <p className="flex items-center gap-1.5 font-semibold text-slate-700">
              <UserCheck className="h-3.5 w-3.5 text-indigo-600" />
              Reviewer Remarks
              {reviewer && (
                <span className="font-normal text-slate-400">
                  ({reviewer.firstName} {reviewer.lastName})
                </span>
              )}
            </p>
            <p className="mt-1 rounded-lg border border-indigo-100 bg-indigo-50/40 p-3 text-slate-700">
              {leave.reviewComment}
            </p>
          </div>
        )}

        {/* Approval History Timeline */}
        <div>
          <p className="mb-2.5 text-xs font-semibold text-slate-700">Approval History</p>
          {history.length === 0 ? (
            <p className="text-xs text-slate-400">No history events recorded.</p>
          ) : (
            <div className="space-y-3 border-l-2 border-slate-200 pl-3.5">
              {history.map((item, idx) => (
                <div key={idx} className="relative text-xs">
                  <span className="absolute -left-[19px] top-1.5 h-2 w-2 rounded-full bg-indigo-600" />
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      {item.status} · {item.actionByName}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {formatDate(item.timestamp)}
                    </span>
                  </div>
                  {item.comment && <p className="mt-0.5 text-slate-500">{item.comment}</p>}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
          <Link
            to={`/leaves/${leave._id}`}
            onClick={onClose}
            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
          >
            Open full page <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          <Button onClick={onClose}>Close</Button>
        </div>
      </div>
    </Modal>
  );
}

