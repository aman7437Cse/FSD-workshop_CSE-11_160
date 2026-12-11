import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowLeft, Info, Pencil, Search } from 'lucide-react';
import { departmentApi } from '../../api/departmentApi';
import { payrollApi } from '../../api/payrollApi';
import { useToast } from '../../context/ToastContext';
import { useDebounce } from '../../hooks/useDebounce';
import { formatCurrency } from '../../utils/formatters';
import { Avatar } from '../../components/common/Avatar';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { EmptyState } from '../../components/common/EmptyState';
import { Input } from '../../components/common/Input';
import { Modal } from '../../components/common/Modal';
import { TableSkeleton } from '../../components/common/Skeleton';

export function SalaryStructurePage() {
  const { toast } = useToast();

  const [rows, setRows] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [deptFilter, setDeptFilter] = useState('');
  const [editingEmp, setEditingEmp] = useState(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { isSubmitting },
  } = useForm();

  const wBasic = Number(watch('basic') || 0);
  const wHra = Number(watch('hra') || 0);
  const wTravel = Number(watch('travelAllowance') || 0);
  const wOtherAllow = Number(watch('otherAllowances') || 0);
  const wTax = Number(watch('taxDeduction') || 0);
  const wPf = Number(watch('pfDeduction') || 0);
  const wOtherDed = Number(watch('otherDeductions') || 0);

  const livePreview = useMemo(() => {
    const gross = wBasic + wHra + wTravel + wOtherAllow;
    const deductions = wTax + wPf + wOtherDed;
    return { gross, deductions, net: Math.max(0, gross - deductions) };
  }, [wBasic, wHra, wTravel, wOtherAllow, wTax, wPf, wOtherDed]);

  useEffect(() => {
    departmentApi
      .list()
      .then((res) => setDepartments(res.data || []))
      .catch(() => {});
  }, []);

  const loadStructures = useCallback(async () => {
    setLoading(true);
    try {
      const res = await payrollApi.listStructures({
        search: debouncedSearch || undefined,
        departmentId: deptFilter || undefined,
      });
      setRows(res.data || []);
    } catch (err) {
      toast.error('Failed to load salary structures', err.message || 'Please try again.');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, deptFilter, toast]);

  useEffect(() => {
    loadStructures();
  }, [loadStructures]);

  const openEditModal = (row) => {
    setEditingEmp(row);
    reset(row.salaryStructure);
  };

  const onSaveStructure = async (values) => {
    try {
      await payrollApi.updateSalaryStructure(editingEmp._id, values);
      toast.success(
        'Salary structure updated',
        `${editingEmp.firstName} ${editingEmp.lastName}'s compensation updated.`
      );
      setEditingEmp(null);
      loadStructures();
    } catch (err) {
      toast.error('Update failed', err.message || 'Could not update salary structure.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link to="/payroll">
            <Button variant="outline" size="sm" icon={ArrowLeft}>
              Payroll Dashboard
            </Button>
          </Link>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Salary Structures
            </h1>
            <p className="text-xs text-slate-500">
              Configure employee-specific Basic Salary, Allowances, and Deductions in INR.
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3 text-xs text-indigo-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
        <span>
          <strong>Configurable Components:</strong> Tax and Provident Fund deductions are configurable per employee for illustrative HR payroll computation. Updating a salary structure applies to future payroll runs without altering historical payslips.
        </span>
      </div>

      <Card padding="p-0" className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employee or ID..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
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
        </div>

        {loading ? (
          <TableSkeleton rows={6} cols={7} />
        ) : rows.length === 0 ? (
          <EmptyState title="No employees found" description="Try adjusting your search or filter." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Employee</th>
                  <th className="px-4 py-3">Basic</th>
                  <th className="px-4 py-3">Allowances</th>
                  <th className="px-4 py-3">Gross</th>
                  <th className="px-4 py-3">Deductions</th>
                  <th className="px-4 py-3">Net Salary</th>
                  <th className="px-5 py-3 text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {rows.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <Avatar
                          firstName={r.firstName}
                          lastName={r.lastName}
                          src={r.profileImage}
                          size="xs"
                        />
                        <div>
                          <p className="text-xs font-semibold text-slate-900">
                            {r.firstName} {r.lastName}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {r.employeeCode} · {r.departmentId?.name || '—'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs tabular-nums">
                      {formatCurrency(r.salaryStructure.basic)}
                    </td>
                    <td className="px-4 py-3.5 text-xs tabular-nums">
                      {formatCurrency(r.computed.totalAllowances)}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-slate-800 tabular-nums">
                      {formatCurrency(r.computed.grossPay)}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-rose-600 tabular-nums">
                      - {formatCurrency(r.computed.totalDeductions)}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-bold text-slate-900 tabular-nums">
                      {formatCurrency(r.computed.netPay)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Button
                        variant="outline"
                        size="xs"
                        icon={Pencil}
                        onClick={() => openEditModal(r)}
                      >
                        Configure
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        isOpen={Boolean(editingEmp)}
        onClose={() => setEditingEmp(null)}
        title={
          editingEmp ? `Salary Structure · ${editingEmp.firstName} ${editingEmp.lastName}` : ''
        }
        subtitle="Define monthly earnings and configurable deduction components (INR)"
        size="lg"
      >
        <form onSubmit={handleSubmit(onSaveStructure)} className="space-y-5">
          <div>
            <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Earnings Components
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Input label="Basic Salary" type="number" required {...register('basic', { min: 0 })} />
              <Input label="HRA" type="number" {...register('hra', { min: 0 })} />
              <Input label="Travel Allowance" type="number" {...register('travelAllowance', { min: 0 })} />
              <Input label="Other Allowances" type="number" {...register('otherAllowances', { min: 0 })} />
            </div>
          </div>

          <div>
            <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Configurable Deductions
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Input label="Tax Deduction" type="number" {...register('taxDeduction', { min: 0 })} />
              <Input label="Provident Fund (PF)" type="number" {...register('pfDeduction', { min: 0 })} />
              <Input label="Other Deductions" type="number" {...register('otherDeductions', { min: 0 })} />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
            <div>
              <span className="text-slate-500">Gross Salary</span>
              <p className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums">
                {formatCurrency(livePreview.gross)}
              </p>
            </div>
            <div>
              <span className="text-slate-500">Total Deductions</span>
              <p className="mt-0.5 text-sm font-bold text-rose-600 tabular-nums">
                - {formatCurrency(livePreview.deductions)}
              </p>
            </div>
            <div>
              <span className="text-slate-500">Estimated Net</span>
              <p className="mt-0.5 text-sm font-bold text-indigo-700 tabular-nums">
                {formatCurrency(livePreview.net)}
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-2.5">
            <Button variant="outline" onClick={() => setEditingEmp(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting}>
              Save Structure
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

