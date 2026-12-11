import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowUpDown,
  Download,
  Eye,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { departmentApi } from '../../api/departmentApi';
import { employeeApi } from '../../api/employeeApi';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDebounce } from '../../hooks/useDebounce';
import { EMPLOYEE_STATUSES, EMPLOYMENT_TYPES } from '../../utils/constants';
import { exportToCsv, formatDate } from '../../utils/formatters';
import { Avatar } from '../../components/common/Avatar';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/EmptyState';
import { Pagination } from '../../components/common/Pagination';
import { TableSkeleton } from '../../components/common/Skeleton';
import { EditEmployeeModal } from './EditEmployeeModal';

function SortHeader({ label, column, sortBy, onToggleSort }) {
  return (
    <button
      type="button"
      onClick={() => onToggleSort(column)}
      className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 hover:text-slate-800"
    >
      {label}
      <ArrowUpDown
        className={`h-3 w-3 ${sortBy === column ? 'text-indigo-600' : 'text-slate-300'}`}
      />
    </button>
  );
}

export function EmployeesListPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  const isAdmin = user?.role === 'ADMIN';

  const [employees, setEmployees] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 8, total: 0, totalPages: 1 });
  const [departments, setDepartments] = useState([]);
  const [allManagers, setAllManagers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [employmentTypeFilter, setEmploymentTypeFilter] = useState('');
  const [sortBy, setSortBy] = useState('employeeCode');
  const [sortOrder, setSortOrder] = useState('asc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  const [editingEmployee, setEditingEmployee] = useState(null);
  const [deletingEmployee, setDeletingEmployee] = useState(null);
  const [deletingLoading, setDeletingLoading] = useState(false);

  const fetchReferenceData = useCallback(async () => {
    try {
      const [deptRes, mgrRes] = await Promise.all([
        departmentApi.list(),
        employeeApi.list({ limit: 100 }),
      ]);
      setDepartments(deptRes.data || []);
      setAllManagers(mgrRes.data || []);
    } catch {
      // Non-fatal reference error handled on main fetch
    }
  }, []);

  const fetchEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const res = await employeeApi.list({
        page: currentPage,
        limit: pageSize,
        search: debouncedSearch || undefined,
        departmentId: departmentFilter || undefined,
        status: statusFilter || undefined,
        employmentType: employmentTypeFilter || undefined,
        sortBy,
        sortOrder,
      });
      setEmployees(res.data || []);
      setMeta(res.meta || { page: currentPage, limit: pageSize, total: 0, totalPages: 1 });
    } catch (err) {
      toast.error('Failed to load employees', err.message || 'Please try again.');
    } finally {
      setLoading(false);
    }
  }, [
    currentPage,
    pageSize,
    debouncedSearch,
    departmentFilter,
    statusFilter,
    employmentTypeFilter,
    sortBy,
    sortOrder,
    toast,
  ]);

  useEffect(() => {
    fetchReferenceData();
  }, [fetchReferenceData]);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  const toggleSort = (column) => {
    if (sortBy === column) {
      setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(column);
      setSortOrder('asc');
    }
    setCurrentPage(1);
  };

  const handleExport = async () => {
    try {
      const res = await employeeApi.list({
        page: 1,
        limit: 100,
        search: debouncedSearch || undefined,
        departmentId: departmentFilter || undefined,
        status: statusFilter || undefined,
        employmentType: employmentTypeFilter || undefined,
        sortBy,
        sortOrder,
      });
      const rows = (res.data || []).map((e) => [
        e.employeeCode,
        `${e.firstName} ${e.lastName}`,
        e.userId?.email || '',
        e.departmentId?.name || '',
        e.designation,
        formatDate(e.joiningDate),
        e.status,
      ]);
      exportToCsv(
        'employees-directory.csv',
        ['Employee ID', 'Full Name', 'Email', 'Department', 'Designation', 'Joining Date', 'Status'],
        rows
      );
      toast.success('Export complete', `Exported ${rows.length} employee record(s) to CSV.`);
    } catch (err) {
      toast.error('Export failed', err.message || 'Could not export employee records.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingEmployee) return;
    setDeletingLoading(true);
    try {
      const res = await employeeApi.remove(deletingEmployee._id);
      toast.success('Employee updated', res.message || 'Employee removed or deactivated.');
      setDeletingEmployee(null);
      fetchEmployees();
      fetchReferenceData();
    } catch (err) {
      toast.error('Action failed', err.message || 'Could not process employee removal.');
    } finally {
      setDeletingLoading(false);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setDepartmentFilter('');
    setStatusFilter('');
    setEmploymentTypeFilter('');
    setCurrentPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Employees
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {isAdmin
              ? 'Manage organization directory, department assignments, and compensation.'
              : 'View and track your assigned direct reports.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="outline" icon={Download} onClick={handleExport}>
            Export CSV
          </Button>
          {isAdmin && (
            <Button icon={Plus} onClick={() => navigate('/employees/new')}>
              Add Employee
            </Button>
          )}
        </div>
      </div>

      <Card padding="p-0" className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search name, ID, email, or role..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
            />
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <select
              value={departmentFilter}
              onChange={(e) => {
                setDepartmentFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter by department"
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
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
              aria-label="Filter by status"
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All Statuses</option>
              {EMPLOYEE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace('_', ' ')}
                </option>
              ))}
            </select>

            <select
              value={employmentTypeFilter}
              onChange={(e) => {
                setEmploymentTypeFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter by employment type"
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All Types</option>
              {EMPLOYMENT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>

            {(search || departmentFilter || statusFilter || employmentTypeFilter) && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-2 text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <TableSkeleton rows={pageSize} cols={7} />
        ) : employees.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No employees match your filters"
            description="Try adjusting your search query, department, or status filters."
            action={
              <Button variant="outline" size="sm" onClick={resetFilters}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70">
                  <th className="px-5 py-3">
                    <SortHeader label="Employee" column="fullName" sortBy={sortBy} onToggleSort={toggleSort} />
                  </th>
                  <th className="px-4 py-3">
                    <SortHeader label="Employee ID" column="employeeCode" sortBy={sortBy} onToggleSort={toggleSort} />
                  </th>
                  <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Department
                  </th>
                  <th className="px-4 py-3">
                    <SortHeader label="Designation" column="designation" sortBy={sortBy} onToggleSort={toggleSort} />
                  </th>
                  <th className="px-4 py-3">
                    <SortHeader label="Joining Date" column="joiningDate" sortBy={sortBy} onToggleSort={toggleSort} />
                  </th>
                  <th className="px-4 py-3">
                    <SortHeader label="Status" column="status" sortBy={sortBy} onToggleSort={toggleSort} />
                  </th>
                  <th className="px-5 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {employees.map((emp) => (
                  <tr key={emp._id} className="transition-colors hover:bg-slate-50/80">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <Avatar
                          firstName={emp.firstName}
                          lastName={emp.lastName}
                          src={emp.profileImage}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <Link
                            to={`/employees/${emp._id}`}
                            className="block truncate font-semibold text-slate-900 hover:text-indigo-600"
                          >
                            {emp.firstName} {emp.lastName}
                          </Link>
                          <span className="block truncate text-xs text-slate-500">
                            {emp.userId?.email || '—'}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs font-medium text-slate-600">
                      {emp.employeeCode}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-slate-700">
                      {emp.departmentId ? (
                        <Link
                          to={`/departments/${emp.departmentId._id}`}
                          className="hover:text-indigo-600"
                        >
                          {emp.departmentId.name}
                        </Link>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">{emp.designation}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 tabular-nums">
                      {formatDate(emp.joiningDate)}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge status={emp.status} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => navigate(`/employees/${emp._id}`)}
                          title="View profile"
                          aria-label={`View ${emp.firstName} ${emp.lastName}`}
                          className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-indigo-600"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => setEditingEmployee(emp)}
                              title="Edit employee"
                              aria-label={`Edit ${emp.firstName} ${emp.lastName}`}
                              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-900"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingEmployee(emp)}
                              title="Deactivate or delete employee"
                              aria-label={`Remove ${emp.firstName} ${emp.lastName}`}
                              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          currentPage={meta.page}
          totalItems={meta.total}
          pageSize={meta.limit}
          onPageChange={setCurrentPage}
          onPageSizeChange={(sz) => {
            setPageSize(sz);
            setCurrentPage(1);
          }}
        />
      </Card>

      <EditEmployeeModal
        employee={editingEmployee}
        departments={departments}
        managers={allManagers}
        isOpen={Boolean(editingEmployee)}
        onClose={() => setEditingEmployee(null)}
        onSaved={() => {
          fetchEmployees();
          fetchReferenceData();
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingEmployee)}
        onClose={() => setDeletingEmployee(null)}
        onConfirm={handleConfirmDelete}
        loading={deletingLoading}
        title="Deactivate / Remove Employee"
        message={
          deletingEmployee
            ? `Remove ${deletingEmployee.firstName} ${deletingEmployee.lastName} (${deletingEmployee.employeeCode})? If they have historical attendance, leaves, payroll, or direct reports, their account will be safely deactivated instead of permanently deleted.`
            : ''
        }
        confirmLabel="Confirm"
      />
    </div>
  );
}
