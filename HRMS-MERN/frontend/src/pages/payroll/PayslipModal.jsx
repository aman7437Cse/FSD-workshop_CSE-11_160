import { useState } from 'react';
import { Download, Info, Printer } from 'lucide-react';
import { payrollApi } from '../../api/payrollApi';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function PayslipModal({ payslip, isOpen, onClose }) {
  const { toast } = useToast();
  const [downloading, setDownloading] = useState(false);

  if (!payslip) return null;
  const employee = typeof payslip.employeeId === 'object' ? payslip.employeeId : null;
  const department = employee?.departmentId;
  const periodLabel = `${MONTH_NAMES[(payslip.month || 1) - 1]} ${payslip.year}`;

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      const blob = await payrollApi.downloadSlipPdf(payslip._id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const code = employee?.employeeCode || 'EMP';
      a.download = `Payslip-${code}-${payslip.year}-${String(payslip.month).padStart(2, '0')}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('PDF downloaded', `Saved ${periodLabel} salary slip.`);
    } catch (err) {
      toast.error('PDF download failed', err.message || 'Could not download salary slip.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Salary Slip · ${periodLabel}`}
      subtitle="PeopleCore Technologies Pvt. Ltd. — Official Monthly Payslip"
      size="lg"
    >
      <div className="space-y-5">
        {/* Corporate Header Banner */}
        <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/80 p-4">
          <div className="space-y-1 text-xs">
            <p className="text-sm font-bold text-slate-900">
              {employee ? `${employee.firstName} ${employee.lastName}` : 'Employee'}
            </p>
            <p className="text-slate-600">
              {employee?.employeeCode} · {employee?.designation}
            </p>
            <p className="text-slate-500">Department: {department?.name || '—'}</p>
          </div>
          <div className="space-y-1 text-right text-xs">
            <Badge status={payslip.status} />
            <p className="text-slate-500 tabular-nums">
              Working Days: <strong className="text-slate-800">{payslip.workingDays}</strong> · Present:{' '}
              <strong className="text-slate-800">{payslip.presentDays}</strong> · Paid Leave:{' '}
              <strong className="text-slate-800">{payslip.paidLeaveDays || 0}</strong>
            </p>
            {payslip.paymentReference && (
              <p className="font-mono text-[11px] text-slate-500">Ref: {payslip.paymentReference}</p>
            )}
          </div>
        </div>

        {/* Earnings vs Deductions */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-4">
            <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Earnings
            </h4>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-600">Basic Salary</dt>
                <dd className="font-medium tabular-nums">{formatCurrency(payslip.earnings?.basic)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600">House Rent Allowance (HRA)</dt>
                <dd className="font-medium tabular-nums">{formatCurrency(payslip.earnings?.hra)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600">Travel Allowance</dt>
                <dd className="font-medium tabular-nums">
                  {formatCurrency(payslip.earnings?.travelAllowance)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600">Other Allowances</dt>
                <dd className="font-medium tabular-nums">
                  {formatCurrency(payslip.earnings?.otherAllowances)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600">Performance Bonus</dt>
                <dd className="font-medium tabular-nums">{formatCurrency(payslip.earnings?.bonus)}</dd>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-2 font-semibold text-slate-900">
                <dt>Gross Salary</dt>
                <dd className="tabular-nums">{formatCurrency(payslip.grossPay)}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-slate-200 p-4">
            <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Deductions
            </h4>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-600">Tax Deduction</dt>
                <dd className="font-medium tabular-nums">{formatCurrency(payslip.deductions?.tax)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600">Provident Fund (PF)</dt>
                <dd className="font-medium tabular-nums">{formatCurrency(payslip.deductions?.pf)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600">Unpaid Leave Deduction</dt>
                <dd className="font-medium tabular-nums">
                  {formatCurrency(payslip.deductions?.unpaidLeaveDeduction)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600">Other Deductions</dt>
                <dd className="font-medium tabular-nums">{formatCurrency(payslip.deductions?.other)}</dd>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-2 font-semibold text-rose-600">
                <dt>Total Deductions</dt>
                <dd className="tabular-nums">- {formatCurrency(payslip.totalDeductions)}</dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Net Take-Home Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-900 px-5 py-4 text-white">
          <div>
            <p className="text-xs text-slate-300">Net Salary Payable (Gross - Deductions)</p>
            {payslip.paidAt && (
              <p className="text-[11px] text-slate-400">Disbursed on {formatDate(payslip.paidAt)}</p>
            )}
          </div>
          <p className="text-2xl font-bold tracking-tight tabular-nums">
            {formatCurrency(payslip.netPay)}
          </p>
        </div>

        {/* Disclaimer */}
        <div className="flex items-start gap-2 rounded-lg border border-slate-200/80 bg-slate-50 px-3.5 py-2.5 text-[11px] text-slate-500">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span>
            {payslip.calculationDisclaimer ||
              'Illustrative calculation using configured employee salary components. Statutory payroll filings must follow applicable law.'}
          </span>
        </div>

        <div className="flex flex-wrap justify-end gap-2.5 no-print">
          <Button variant="outline" icon={Printer} onClick={() => window.print()}>
            Print
          </Button>
          <Button variant="outline" icon={Download} loading={downloading} onClick={handleDownloadPdf}>
            Download PDF
          </Button>
          <Button onClick={onClose}>Close</Button>
        </div>
      </div>
    </Modal>
  );
}
