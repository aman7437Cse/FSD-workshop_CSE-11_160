import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowRight, Building2, Pencil, Plus, Search, Trash2, Users } from 'lucide-react';
import { departmentApi } from '../../api/departmentApi';
import { employeeApi } from '../../api/employeeApi';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDebounce } from '../../hooks/useDebounce';
import { formatDate } from '../../utils/formatters';
import { Avatar } from '../../components/common/Avatar';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/EmptyState';
import { Input } from '../../components/common/Input';
import { Modal } from '../../components/common/Modal';
import { Select } from '../../components/common/Select';
import { CardGridSkeleton } from '../../components/common/Skeleton';
import { Textarea } from '../../components/common/Textarea';

export function DepartmentsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === 'ADMIN';

  const [departments, setDepartments] = useState([]);
  const [managers, setManagers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState('');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [deletingDept, setDeletingDept] = useState(null);
  const [deletingLoading, setDeletingLoading] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm();

  const fetchDepartments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await departmentApi.list({
        search: debouncedSearch || undefined,
        isActive: statusFilter || undefined,
      });
      setDepartments(res.data || []);
    } catch (err) {
      toast.error('Failed to load departments', err.message || 'Please try again.');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, toast]);

  useEffect(() => {
    fetchDepartments();
  }, [fetchDepartments]);

  useEffect(() => {
    if (!isAdmin) return;
    employeeApi
      .list({ limit: 100 })
      .then((res) => setManagers(res.data || []))
      .catch(() => {});
  }, [isAdmin]);

  const openCreateModal = () => {
    setEditingDept(null);
    reset({ name: '', code: '', description: '', headId: '', isActive: 'true' });
    setFormModalOpen(true);
  };

  const openEditModal = (dept) => {
    setEditingDept(dept);
    reset({
      name: dept.name,
      code: dept.code,
      description: dept.description || '',
      headId: dept.headId?._id || '',
      isActive: dept.isActive ? 'true' : 'false',
    });
    setFormModalOpen(true);
  };

  const onSubmitDept = async (values) => {
    try {
      const payload = {
        name: values.name.trim(),
        code: values.code?.trim() ? values.code.trim().toUpperCase() : undefined,
        description: values.description?.trim() || '',
        headId: values.headId || null,
        isActive: values.isActive === 'true',
      };

      if (editingDept) {
        await departmentApi.update(editingDept._id, payload);
        toast.success('Department updated', `${payload.name} saved to MongoDB.`);
      } else {
        await departmentApi.create(payload);
        toast.success('Department created', `${payload.name} added to organization.`);
      }
      setFormModalOpen(false);
      fetchDepartments();
    } catch (err) {
      toast.error('Operation failed', err.message || 'Could not save department.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingDept) return;
    setDeletingLoading(true);
    try {
      const res = await departmentApi.remove(deletingDept._id);
      toast.success('Department updated', res.message || 'Department updated.');
      setDeletingDept(null);
      fetchDepartments();
    } catch (err) {
      toast.error('Action failed', err.message || 'Could not process department removal.');
    } finally {
      setDeletingLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Departments
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Structure organizational units, assign department managers, and inspect team rosters.
          </p>
        </div>
        {isAdmin && (
          <Button icon={Plus} onClick={openCreateModal}>
            Add Department
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search departments by name or code..."
            className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter department status"
          className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
        >
          <option value="">All Statuses</option>
          <option value="true">Active Only</option>
          <option value="false">Inactive Only</option>
        </select>
      </div>

      {/* Department Grid */}
      {loading ? (
        <CardGridSkeleton count={6} />
      ) : departments.length === 0 ? (
        <Card>
          <EmptyState
            icon={Building2}
            title="No departments found"
            description="Adjust your search filter or create a new department."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {departments.map((dept) => {
            const head = dept.headId;
            return (
              <Card
                key={dept._id}
                className={`flex flex-col justify-between transition-all duration-150 hover:border-slate-300 hover:shadow-sm ${
                  !dept.isActive ? 'opacity-75 bg-slate-50/60' : ''
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-indigo-100 bg-indigo-50 text-xs font-bold text-indigo-700">
                        {dept.code}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <Link
                            to={`/departments/${dept._id}`}
                            className="text-base font-semibold text-slate-900 hover:text-indigo-600"
                          >
                            {dept.name}
                          </Link>
                          <Badge
                            label={dept.isActive ? 'Active' : 'Inactive'}
                            variant={dept.isActive ? 'success' : 'neutral'}
                          />
                        </div>
                        <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                          {dept.employeeCount} {dept.employeeCount === 1 ? 'employee' : 'employees'} · Created{' '}
                          {formatDate(dept.createdAt)}
                        </p>
                      </div>
                    </div>

                    {isAdmin && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(dept)}
                          aria-label={`Edit ${dept.name}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-800"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingDept(dept)}
                          aria-label={`Deactivate or delete ${dept.name}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-600">
                    {dept.description || 'No department summary provided.'}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5">
                  {head ? (
                    <div className="flex min-w-0 items-center gap-2">
                      <Avatar
                        firstName={head.firstName}
                        lastName={head.lastName}
                        src={head.profileImage}
                        size="xs"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-slate-800">
                          {head.firstName} {head.lastName}
                        </p>
                        <p className="text-[10px] text-slate-400">Department Manager</p>
                      </div>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-400">No manager assigned</span>
                  )}

                  <Link
                    to={`/departments/${dept._id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-indigo-600"
                  >
                    <Users className="h-3.5 w-3.5" />
                    View
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        title={editingDept ? `Edit ${editingDept.name}` : 'Create Department'}
        subtitle="Configure department identity, status, and manager"
      >
        <form onSubmit={handleSubmit(onSubmitDept)} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Input
                label="Department Name"
                required
                placeholder="e.g. Data Platform"
                error={errors.name?.message}
                {...register('name', {
                  required: 'Department name is required',
                  minLength: { value: 2, message: 'At least 2 characters' },
                })}
              />
            </div>
            <Input
              label="Code"
              placeholder="Auto if blank"
              error={errors.code?.message}
              {...register('code', {
                pattern: {
                  value: /^$|^[A-Za-z0-9-]{2,15}$/,
                  message: '2–15 alphanumeric chars',
                },
              })}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Department Manager"
              placeholder="Unassigned"
              options={managers.map((e) => ({
                value: e._id,
                label: `${e.firstName} ${e.lastName} (${e.designation})`,
              }))}
              {...register('headId')}
            />
            <Select
              label="Status"
              options={[
                { value: 'true', label: 'Active' },
                { value: 'false', label: 'Inactive' },
              ]}
              {...register('isActive')}
            />
          </div>

          <Textarea
            label="Description"
            placeholder="Brief overview of department scope and responsibilities..."
            {...register('description')}
          />

          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={() => setFormModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting}>
              {editingDept ? 'Save changes' : 'Create Department'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deletingDept)}
        onClose={() => setDeletingDept(null)}
        onConfirm={handleConfirmDelete}
        loading={deletingLoading}
        title="Deactivate / Delete Department"
        message={
          deletingDept
            ? deletingDept.employeeCount > 0
              ? `${deletingDept.name} currently has ${deletingDept.employeeCount} assigned employee(s). Confirming will safely deactivate this department without breaking employee references.`
              : `Permanently delete empty department ${deletingDept.name} (${deletingDept.code})?`
            : ''
        }
        confirmLabel={deletingDept?.employeeCount > 0 ? 'Deactivate' : 'Delete'}
      />
    </div>
  );
}
