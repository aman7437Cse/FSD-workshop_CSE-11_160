import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Download, Eye, FileText, Info } from 'lucide-react';
import { payrollApi } from '../../api/payrollApi';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { EmptyState } from '../../components/common/EmptyState';
import { PayslipModal } from './PayslipModal';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function SalarySlipsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === 'ADMIN';

  const [data, setData] = useState({ salaryStructure: null, items: [] });
  const [loading, setLoading] = useState(true);
  const [selectedSlip, setSelectedSlip] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);

  const loadMyPayroll = useCallback(async () => {
    setLoading(true);
    try {
      const res = await payrollApi.getMy();
      setData(res.data || { salaryStructure: null, items: [] });
    } catch (err) {
      toast.error('Failed to load salary slips', err.message || 'Please try again.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadMyPayroll();
  }, [loadMyPayroll]);

  const handleDownloadPdf = async (slip) => {
    setDownloadingId(slip._id);
    try {
      const blob = await payrollApi.downloadSlipPdf(slip._id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const code = slip.employeeId?.employeeCode || user?.employeeCode || 'EMP';
      a.download = `Payslip-${code}-${slip.year}-${String(slip.month).padStart(2, '0')}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('PDF downloaded', `Downloaded ${MONTHS[slip.month - 1]} ${slip.year} payslip.`);
    } catch (err) {
      toast.error('Download failed', err.message || 'Unable to download PDF.');
    } finally {
      setDownloadingId(null);
    }
  };

  const s = data.salaryStructure;
  const slips = data.items || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {isAdmin && (
            <Link to="/payroll">
              <Button variant="outline" size="sm" icon={ArrowLeft}>
                Payroll Dashboard
              </Button>
            </Link>
          )}
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              My Salary &amp; Payslips
            </h1>
            <p className="text-xs text-slate-500">
              View your configured compensation structure and download official PDF salary slips.
            </p>
          </div>
        </div>
      </div>

      {/* Configured Salary Structure Card */}
      {s && (
        <Card>
          <CardHeader
            title="Current Salary Details (Monthly INR)"
            subtitle="Configured components used as baseline for monthly payroll generation"
          />
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7 text-xs">
            <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
              <span className="text-slate-500">Basic</span>
              <p className="mt-1 font-semibold text-slate-900 tabular-nums">{formatCurrency(s.basic)}</p>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
              <span className="text-slate-500">HRA</span>
              <p className="mt-1 font-semibold text-slate-900 tabular-nums">{formatCurrency(s.hra)}</p>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
              <span className="text-slate-500">Travel</span>
              <p className="mt-1 font-semibold text-slate-900 tabular-nums">
                {formatCurrency(s.travelAllowance)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
              <span className="text-slate-500">Other Allow.</span>
              <p className="mt-1 font-semibold text-slate-900 tabular-nums">
                {formatCurrency(s.otherAllowances)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
              <span className="text-slate-500">Tax + PF</span>
              <p className="mt-1 font-semibold text-rose-600 tabular-nums">
                - {formatCurrency((s.taxDeduction || 0) + (s.pfDeduction || 0) + (s.otherDeductions || 0))}
              </p>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
              <span className="text-slate-500">Est. Gross</span>
              <p className="mt-1 font-bold text-slate-900 tabular-nums">
                {formatCurrency(s.estimatedGross)}
              </p>
            </div>
            <div className="rounded-lg border border-indigo-100 bg-indigo-50/80 p-3">
              <span className="text-indigo-700 font-medium">Est. Net</span>
              <p className="mt-1 font-bold text-indigo-900 tabular-nums">
                {formatCurrency(s.estimatedNet)}
              </p>
            </div>
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-400">
            <Info className="h-3.5 w-3.5 shrink-0" />
            Illustrative compensation summary based on configured HR components.
          </p>
        </Card>
      )}

      {/* Monthly Payslips Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 animate-pulse">
          {[1, 2, 3].map((k) => (
            <div key={k} className="h-56 rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : slips.length === 0 ? (
        <Card>
          <EmptyState
            icon={FileText}
            title="No published salary slips yet"
            description="Once HR processes your monthly payroll, your payslips will appear here for viewing and PDF download."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {slips.map((slip) => (
            <Card
              key={slip._id}
              className="flex flex-col justify-between transition-all hover:border-slate-300 hover:shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900">
                    {MONTHS[slip.month - 1]} {slip.year}
                  </span>
                  <Badge status={slip.status} />
                </div>

                <p className="mt-4 text-2xl font-bold text-slate-900 tabular-nums">
                  {formatCurrency(slip.netPay)}
                </p>
                <p className="text-xs text-slate-500">Net Salary Payable</p>

                <dl className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Gross Salary</dt>
                    <dd className="font-medium tabular-nums">{formatCurrency(slip.grossPay)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Total Deductions</dt>
                    <dd className="font-medium text-rose-600 tabular-nums">
                      - {formatCurrency(slip.totalDeductions)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Paid Date</dt>
                    <dd className="text-slate-700">
                      {slip.paidAt ? formatDate(slip.paidAt) : 'Processed'}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  icon={Eye}
                  onClick={() => setSelectedSlip(slip)}
                >
                  Preview
                </Button>
                <Button
                  size="sm"
                  icon={Download}
                  loading={downloadingId === slip._id}
                  onClick={() => handleDownloadPdf(slip)}
                >
                  PDF
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <PayslipModal
        payslip={selectedSlip}
        isOpen={Boolean(selectedSlip)}
        onClose={() => setSelectedSlip(null)}
      />
    </div>
  );
}
