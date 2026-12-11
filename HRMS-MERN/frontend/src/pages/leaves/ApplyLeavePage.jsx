import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowLeft, CalendarPlus, Info } from 'lucide-react';
import { leaveApi } from '../../api/leaveApi';
import { useToast } from '../../context/ToastContext';
import { LEAVE_TYPES } from '../../utils/constants';
import { calculateBusinessDays } from '../../utils/formatters';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Textarea } from '../../components/common/Textarea';

function calcCalendarDays(startStr, endStr) {
  if (!startStr || !endStr) return 0;
  const s = new Date(startStr);
  const e = new Date(endStr);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 0;
  return Math.round((e.getTime() - s.getTime()) / 86400000) + 1;
}

export function ApplyLeavePage() {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [balances, setBalances] = useState({ casual: 0, sick: 0, earned: 0 });
  const [policy, setPolicy] = useState(null);
  const [loadingInit, setLoadingInit] = useState(true);

  const todayIso = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      leaveType: 'CASUAL',
      startDate: todayIso,
      endDate: todayIso,
      reason: '',
    },
  });

  useEffect(() => {
    leaveApi
      .getMy({ limit: 1 })
      .then((res) => {
        if (res.data?.leaveBalances) setBalances(res.data.leaveBalances);
        if (res.data?.policy) setPolicy(res.data.policy);
      })
      .catch(() => {})
      .finally(() => setLoadingInit(false));
  }, []);

  const leaveType = watch('leaveType');
  const startDate = watch('startDate');
  const endDate = watch('endDate');

  const computedDays = useMemo(() => {
    if (policy?.excludeWeekends === false) {
      return calcCalendarDays(startDate, endDate);
    }
    return calculateBusinessDays(startDate, endDate);
  }, [startDate, endDate, policy]);

  const availableBalance = useMemo(() => {
    const key = leaveType?.toLowerCase();
    return balances?.[key] ?? 0;
  }, [leaveType, balances]);

  const exceedsBalance = computedDays > availableBalance;

  const onSubmit = async (values) => {
    if (computedDays <= 0) {
      toast.error('Invalid date range', 'Selected dates contain 0 working leave days.');
      return;
    }
    if (exceedsBalance) {
      toast.error(
        'Insufficient balance',
        `You have ${availableBalance} ${values.leaveType.toLowerCase()} day(s) remaining.`
      );
      return;
    }

    try {
      await leaveApi.apply({
        leaveType: values.leaveType,
        startDate: values.startDate,
        endDate: values.endDate,
        reason: values.reason.trim(),
      });
      toast.success('Leave application submitted', 'Your manager has been notified for approval.');
      navigate('/leaves');
    } catch (err) {
      toast.error('Submission failed', err.message || 'Please check dates and overlap rules.');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-3">
        <Link to="/leaves">
          <Button variant="outline" size="sm" icon={ArrowLeft}>
            Back to Leaves
          </Button>
        </Link>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Apply for Leave</h1>
          <p className="text-xs text-slate-500">
            Submit leave dates for overlap verification, balance check, and manager review.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader
            title="Leave Application Form"
            subtitle={
              policy?.excludeWeekends !== false
                ? 'Weekends are automatically excluded from leave duration'
                : 'Calendar days count toward leave duration'
            }
          />
          <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4" noValidate>
            <Select
              label="Leave Type"
              required
              options={LEAVE_TYPES.map((t) => ({ value: t.value, label: t.label }))}
              {...register('leaveType', { required: 'Please select a leave type' })}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Start Date"
                type="date"
                required
                error={errors.startDate?.message}
                {...register('startDate', { required: 'Start date is required' })}
              />
              <Input
                label="End Date"
                type="date"
                required
                error={errors.endDate?.message}
                {...register('endDate', {
                  required: 'End date is required',
                  validate: (val) =>
                    !startDate || val >= startDate || 'End date cannot be before start date',
                })}
              />
            </div>

            <div
              className={`flex items-center justify-between rounded-xl border px-4 py-3 text-xs ${
                exceedsBalance
                  ? 'border-rose-200 bg-rose-50 text-rose-800'
                  : 'border-indigo-100 bg-indigo-50/70 text-indigo-900'
              }`}
            >
              <span>
                Calculated Duration{' '}
                {exceedsBalance && (
                  <strong className="ml-1 text-rose-700">(Exceeds available {availableBalance}d)</strong>
                )}
              </span>
              <span className="text-sm font-bold tabular-nums">{computedDays} day(s)</span>
            </div>

            <Textarea
              label="Leave Reason"
              required
              rows={4}
              placeholder="Provide reason and work handoff notes..."
              error={errors.reason?.message}
              {...register('reason', {
                required: 'Please enter a reason',
                minLength: { value: 5, message: 'Minimum 5 characters required' },
              })}
            />

            <div className="flex justify-end gap-2.5 pt-2">
              <Button variant="outline" onClick={() => navigate('/leaves')}>
                Cancel
              </Button>
              <Button type="submit" icon={CalendarPlus} loading={isSubmitting || loadingInit}>
                Submit Application
              </Button>
            </div>
          </form>
        </Card>

        <div className="lg:col-span-4 space-y-4">
          <Card>
            <CardHeader title="Available Balances" />
            <dl className="mt-4 space-y-3 text-xs">
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Casual Leave</dt>
                <dd className="font-semibold text-slate-900 tabular-nums">{balances.casual} days</dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Sick Leave</dt>
                <dd className="font-semibold text-slate-900 tabular-nums">{balances.sick} days</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Earned Leave</dt>
                <dd className="font-semibold text-slate-900 tabular-nums">{balances.earned} days</dd>
              </div>
            </dl>
          </Card>

          <Card className="bg-slate-50/80">
            <div className="flex items-start gap-2.5">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
              <div className="text-xs leading-relaxed text-slate-600">
                <p className="font-semibold text-slate-900">Active Leave Policy</p>
                <ul className="mt-1.5 space-y-1">
                  <li>
                    Past dates:{' '}
                    <strong>
                      {policy?.allowPastDates
                        ? `Up to ${policy.maxPastDaysAllowed} day(s) back`
                        : 'Not allowed'}
                    </strong>
                  </li>
                  <li>
                    Max consecutive: <strong>{policy?.maxConsecutiveDays ?? 30} days</strong>
                  </li>
                  <li>Balances deduct only upon manager/HR approval.</li>
                </ul>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
