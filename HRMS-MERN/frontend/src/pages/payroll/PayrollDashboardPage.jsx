import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import {
  CheckCircle2,
  CreditCard,
  Download,
  Eye,
  FileSpreadsheet,
  Pencil,
  Play,
  SlidersHorizontal,
  Wallet,
} from 'lucide-react';
import { departmentApi } from '../../api/departmentApi';
import { payrollApi } from '../../api/payrollApi';
import { useToast } from '../../context/ToastContext';
import { formatCurrency } from '../../utils/formatters';
import { Avatar } from '../../components/common/Avatar';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { EmptyState } from '../../components/common/EmptyState';
import { Input } from '../../components/common/Input';
import { Modal } from '../../components/common/Modal';
import { Pagination } from '../../components/common/Pagination';
import { Select } from '../../components/common/Select';
import { TableSkeleton } from '../../components/common/Skeleton';
import { StatCard } from '../../components/common/StatCard';
import { PayslipModal } from './PayslipModal';

export function PayrollDashboardPage() {
  const { toast } = useToast();

  const [records, setRecords] = useState([]);
  const [periodTotals, setPeriodTotals] = useState({
    totalGross: 0,
    totalDeductions: 0,
    totalNet: 0,
    paidCount: 0,
  });
  const [meta, setMeta] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);

  const [monthFilter, setMonthFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('2026');
  const [deptFilter, setDeptFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const [generateOpen, setGenerateOpen] = useState(false);
  const [editingPay, setEditingPay] = useState(null);
  const [viewingPay, setViewingPay] = useState(null);

  const {
    register: regGen,
    handleSubmit: handleGenSubmit,
    formState: { isSubmitting: generating },
  } = useForm({
    defaultValues: { month: 12, year: 2026, autoPublish: 'false' },
  });

  const {
    register: regEdit,
    handleSubmit: handleEditSubmit,
    reset: resetEdit,
    formState: { isSubmitting: savingEdit },
  } = useForm();

  useEffect(() => {
    departmentApi
      .list()
      .then((res) => setDepartments(res.data || []))
      .catch(() => {});
  }, []);

  const fetchPayroll = useCallback(async () => {
    setLoading(true);
    try {
      const res = await payrollApi.list({
        month: monthFilter || undefined,
        year: yearFilter || undefined,
        departmentId: deptFilter || undefined,
        status: statusFilter || undefined,
        page: currentPage,
        limit: 15,
      });
      setRecords(res.data?.items || []);
      setPeriodTotals(
        res.data?.periodTotals || {
          totalGross: 0,
          totalDeductions: 0,
          totalNet: 0,
          paidCount: 0,
        }
      );
      setMeta(res.meta || { page: 1, limit: 15, total: 0, totalPages: 1 });
    } catch (err) {
      toast.error('Failed to load payroll', err.message || 'Please try again.');
    } finally {
      setLoading(false);
    }
  }, [monthFilter, yearFilter, deptFilter, statusFilter, currentPage, toast]);

  useEffect(() => {
    fetchPayroll();
  }, [fetchPayroll]);

  const onRunGenerate = async (values) => {
    try {
      const res = await payrollApi.generate({
        month: Number(values.month),
        year: Number(values.year),
        autoPublish: values.autoPublish === 'true',
      });
      const { generatedCount, skippedCount } = res.data;
      setGenerateOpen(false);
      if (generatedCount > 0) {
        toast.success(
          'Payroll generated',
          `Created ${generatedCount} payslip(s) (${skippedCount} skipped as existing).`
        );
      } else {
        toast.info('Already generated', 'All active staff already have payroll for that period.');
      }
      setMonthFilter(String(values.month));
      setYearFilter(String(values.year));
      fetchPayroll();
    } catch (err) {
      toast.error('Payroll generation failed', err.message || 'Unable to generate payroll.');
    }
  };

  const openEditModal = (pay) => {
    setEditingPay(pay);
    resetEdit({
      bonus: pay.earnings?.bonus || 0,
      otherDeduction: pay.deductions?.other || 0,
      status: pay.status,
      paymentReference: pay.paymentReference || '',
    });
  };

  const onSaveEdit = async (values) => {
    try {
      const payload = {
        status: values.status,
        paymentReference: values.paymentReference?.trim() || undefined,
      };
      if (editingPay.status === 'DRAFT') {
        payload.bonus = Number(values.bonus || 0);
        payload.otherDeduction = Number(values.otherDeduction || 0);
      }
      await payrollApi.update(editingPay._id, payload);
      toast.success('Payroll updated', 'Server recalculated totals and saved changes.');
      setEditingPay(null);
      fetchPayroll();
    } catch (err) {
      toast.error('Update failed', err.message || 'Could not update payroll entry.');
    }
  };

  const handleMarkPaid = async (pay) => {
    try {
      await payrollApi.update(pay._id, {
        status: 'PAID',
        paymentReference: `TXN-PC-${pay.year}${String(pay.month).padStart(2, '0')}-${pay._id.slice(-4).toUpperCase()}`,
      });
      toast.success('Marked as Paid', 'Salary transfer recorded and employee notified.');
      fetchPayroll();
    } catch (err) {
      toast.error('Action failed', err.message);
    }
  };

  const handleDownloadPdf = async (pay) => {
    try {
      const blob = await payrollApi.downloadSlipPdf(pay._id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const code = pay.employeeId?.employeeCode || 'EMP';
      a.download = `Payslip-${code}-${pay.year}-${String(pay.month).padStart(2, '0')}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('PDF downloaded', 'Salary slip PDF generated.');
    } catch (err) {
      toast.error('Download failed', err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Payroll Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Configure salary structures, generate monthly payroll runs, and publish PDF salary slips.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/payroll/structures">
            <Button variant="outline" icon={SlidersHorizontal}>
              Salary Structures
            </Button>
          </Link>
          <Link to="/payroll/slips">
            <Button variant="outline" icon={FileSpreadsheet}>
              My Salary Slips
            </Button>
          </Link>
          <Button icon={Play} onClick={() => setGenerateOpen(true)}>
            Generate Payroll
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Gross Payroll"
          value={formatCurrency(periodTotals.totalGross)}
          subtitle={`${meta.total} payroll record(s)`}
          icon={Wallet}
          accent="indigo"
        />
        <StatCard
          title="Net Disbursement"
          value={formatCurrency(periodTotals.totalNet)}
          subtitle="Gross minus total deductions"
          icon={CreditCard}
          accent="navy"
        />
        <StatCard
          title="Configured Deductions"
          value={formatCurrency(periodTotals.totalDeductions)}
          subtitle="Tax, PF & other deductions"
          icon={FileSpreadsheet}
          accent="violet"
        />
        <StatCard
          title="Paid Salary Slips"
          value={`${periodTotals.paidCount} / ${meta.total}`}
          subtitle="Completed bank disbursements"
          icon={CheckCircle2}
          accent="emerald"
        />
      </div>

      {/* Payroll History Table */}
      <Card padding="p-0" className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
          <h2 className="text-sm font-semibold text-slate-900">Payroll History</h2>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={monthFilter}
              onChange={(e) => {
                setMonthFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter month"
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
            >
              <option value="">All Months</option>
              {[
                'January', 'February', 'March', 'April', 'May', 'June',
                'July', 'August', 'September', 'October', 'November', 'December',
              ].map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
            <select
              value={yearFilter}
              onChange={(e) => {
                setYearFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter year"
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
            >
              <option value="2026">2026</option>
              <option value="2027">2027</option>
              <option value="2025">2025</option>
            </select>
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
              <option value="DRAFT">Draft</option>
              <option value="PROCESSED">Processed</option>
              <option value="PAID">Paid</option>
            </select>
          </div>
        </div>

        {loading ? (
          <TableSkeleton rows={6} cols={7} />
        ) : records.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="No payroll records for this filter"
            description="Click Generate Payroll to compute monthly salary slips from employee salary structures and attendance."
            action={
              <Button size="sm" onClick={() => setGenerateOpen(true)}>
                Generate Payroll
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Employee</th>
                  <th className="px-4 py-3">Period</th>
                  <th className="px-4 py-3">Basic</th>
                  <th className="px-4 py-3">Gross Pay</th>
                  <th className="px-4 py-3">Deductions</th>
                  <th className="px-4 py-3">Net Pay</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {records.map((p) => {
                  const emp = p.employeeId;
                  return (
                    <tr key={p._id} className="hover:bg-slate-50/70">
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
                      <td className="px-4 py-3.5 text-xs text-slate-600 tabular-nums">
                        {String(p.month).padStart(2, '0')}/{p.year}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700 tabular-nums">
                        {formatCurrency(p.earnings?.basic)}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-slate-800 tabular-nums">
                        {formatCurrency(p.grossPay)}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-rose-600 tabular-nums">
                        - {formatCurrency(p.totalDeductions)}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-bold text-slate-900 tabular-nums">
                        {formatCurrency(p.netPay)}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge status={p.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewingPay(p)}
                            title="Preview payslip"
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadPdf(p)}
                            title="Download PDF slip"
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                          {p.status !== 'PAID' && (
                            <button
                              type="button"
                              onClick={() => openEditModal(p)}
                              title="Edit payroll"
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                          )}
                          {p.status !== 'PAID' && (
                            <button
                              type="button"
                              onClick={() => handleMarkPaid(p)}
                              className="ml-1 rounded-md bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                            >
                              Mark Paid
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
          currentPage={meta.page}
          totalItems={meta.total}
          pageSize={meta.limit || 15}
          onPageChange={setCurrentPage}
        />
      </Card>

      {/* Generate Payroll Modal */}
      <Modal
        isOpen={generateOpen}
        onClose={() => setGenerateOpen(false)}
        title="Generate Monthly Payroll"
        subtitle="Snapshots active employee salary structures & attendance; skips duplicates automatically"
        size="sm"
      >
        <form onSubmit={handleGenSubmit(onRunGenerate)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Month"
              required
              options={[
                { value: 1, label: 'January' },
                { value: 2, label: 'February' },
                { value: 3, label: 'March' },
                { value: 4, label: 'April' },
                { value: 5, label: 'May' },
                { value: 6, label: 'June' },
                { value: 7, label: 'July' },
                { value: 8, label: 'August' },
                { value: 9, label: 'September' },
                { value: 10, label: 'October' },
                { value: 11, label: 'November' },
                { value: 12, label: 'December' },
              ]}
              {...regGen('month')}
            />
            <Input label="Year" type="number" required {...regGen('year')} />
          </div>
          <Select
            label="Initial Status"
            options={[
              { value: 'false', label: 'Save as Draft (Review before publishing)' },
              { value: 'true', label: 'Publish Immediately (Processed)' },
            ]}
            {...regGen('autoPublish')}
          />
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={() => setGenerateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" icon={Play} loading={generating}>
              Run Generation
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Payroll Modal */}
      <Modal
        isOpen={Boolean(editingPay)}
        onClose={() => setEditingPay(null)}
        title="Update Payroll Entry"
        subtitle="Adjust bonus/deductions (Draft only) or publish salary slip"
        size="sm"
      >
        <form onSubmit={handleEditSubmit(onSaveEdit)} className="space-y-4">
          {editingPay?.status === 'DRAFT' && (
            <>
              <Input label="Performance Bonus (INR)" type="number" {...regEdit('bonus')} />
              <Input label="Other Deductions (INR)" type="number" {...regEdit('otherDeduction')} />
            </>
          )}
          <Select
            label="Payroll Status"
            options={[
              { value: 'DRAFT', label: 'Draft' },
              { value: 'PROCESSED', label: 'Processed (Visible to Employee)' },
              { value: 'PAID', label: 'Paid (Disbursed & Locked)' },
            ]}
            {...regEdit('status')}
          />
          <Input label="Payment Reference" placeholder="e.g. TXN-PC-202612-001" {...regEdit('paymentReference')} />
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={() => setEditingPay(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingEdit}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      <PayslipModal
        payslip={viewingPay}
        isOpen={Boolean(viewingPay)}
        onClose={() => setViewingPay(null)}
      />
    </div>
  );
}
