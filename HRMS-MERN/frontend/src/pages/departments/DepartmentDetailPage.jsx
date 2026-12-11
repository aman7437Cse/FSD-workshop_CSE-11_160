import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowLeft, Building2, Calendar, Eye, Pencil, Users } from 'lucide-react';
import { departmentApi } from '../../api/departmentApi';
import { employeeApi } from '../../api/employeeApi';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/formatters';
import { Avatar } from '../../components/common/Avatar';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { EmptyState } from '../../components/common/EmptyState';
import { Input } from '../../components/common/Input';
import { Modal } from '../../components/common/Modal';
import { Select } from '../../components/common/Select';
import { Textarea } from '../../components/common/Textarea';

export function DepartmentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === 'ADMIN';
  const canViewProfiles = user?.role === 'ADMIN' || user?.role === 'MANAGER';

  const [department, setDepartment] = useState(null);
  const [managers, setManagers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm();

  const loadDepartment = useCallback(async () => {
    setLoading(true);
    try {
      const res = await departmentApi.getById(id);
      setDepartment(res.data);

      if (isAdmin) {
        const empRes = await employeeApi.list({ limit: 100 });
        setManagers(empRes.data || []);
      }
    } catch (err) {
      toast.error('Failed to load department', err.message || 'Department not found.');
    } finally {
      setLoading(false);
    }
  }, [id, isAdmin, toast]);

  useEffect(() => {
    loadDepartment();
  }, [loadDepartment]);

  const openEdit = () => {
    if (!department) return;
    reset({
      name: department.name,
      code: department.code,
      description: department.description || '',
      headId: department.headId?._id || '',
      isActive: department.isActive ? 'true' : 'false',
    });
    setEditOpen(true);
  };

  const onSaveEdit = async (values) => {
    try {
      await departmentApi.update(department._id, {
        name: values.name.trim(),
        code: values.code.trim().toUpperCase(),
        description: values.description.trim(),
        headId: values.headId || null,
        isActive: values.isActive === 'true',
      });
      toast.success('Department updated', `${values.name} saved.`);
      setEditOpen(false);
      loadDepartment();
    } catch (err) {
      toast.error('Update failed', err.message || 'Could not update department.');
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-9 w-36 rounded-lg bg-slate-200" />
        <div className="h-36 rounded-xl border border-slate-200 bg-white" />
        <div className="h-64 rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (!department) {
    return (
      <Card>
        <EmptyState
          icon={Building2}
          title="Department not found"
          description="The requested department does not exist."
          action={
            <Button variant="outline" onClick={() => navigate('/departments')}>
              Back to Departments
            </Button>
          }
        />
      </Card>
    );
  }

  const head = department.headId;
  const members = department.employees || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="outline" size="sm" icon={ArrowLeft} onClick={() => navigate('/departments')}>
          All Departments
        </Button>
        {isAdmin && (
          <Button size="sm" icon={Pencil} onClick={openEdit}>
            Edit Department
          </Button>
        )}
      </div>

      {/* Department Header Card */}
      <Card>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-indigo-100 bg-indigo-50 text-sm font-bold text-indigo-700">
              {department.code}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl font-bold text-slate-900">{department.name}</h1>
                <Badge
                  label={department.isActive ? 'Active' : 'Inactive'}
                  variant={department.isActive ? 'success' : 'neutral'}
                />
              </div>
              <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
                {department.description || 'No department description provided.'}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-5 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-slate-400" />
                  <strong className="text-slate-800 tabular-nums">{department.employeeCount}</strong>{' '}
                  Assigned Employees
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  Created {formatDate(department.createdAt)}
                </span>
              </div>
            </div>
          </div>

          {/* Department Manager Box */}
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 sm:min-w-[240px]">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Department Manager
            </p>
            {head ? (
              <div className="mt-2 flex items-center gap-2.5">
                <Avatar
                  firstName={head.firstName}
                  lastName={head.lastName}
                  src={head.profileImage}
                  size="sm"
                />
                <div className="min-w-0">
                  {canViewProfiles ? (
                    <Link
                      to={`/employees/${head._id}`}
                      className="block truncate text-xs font-semibold text-slate-900 hover:text-indigo-600"
                    >
                      {head.firstName} {head.lastName}
                    </Link>
                  ) : (
                    <p className="truncate text-xs font-semibold text-slate-900">
                      {head.firstName} {head.lastName}
                    </p>
                  )}
                  <p className="truncate text-[11px] text-slate-500">{head.designation}</p>
                </div>
              </div>
            ) : (
              <p className="mt-2 text-xs text-slate-500">No manager assigned</p>
            )}
          </div>
        </div>
      </Card>

      {/* Department Employees Table */}
      <Card padding="p-0" className="overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <CardHeader
            title={`Department Employees (${members.length})`}
            subtitle={`Roster of team members assigned to ${department.name}`}
          />
        </div>

        {members.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No employees in this department"
            description="Assign employees to this department from the Employee Directory."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Employee</th>
                  <th className="px-4 py-3">Employee ID</th>
                  <th className="px-4 py-3">Designation</th>
                  <th className="px-4 py-3">Joining Date</th>
                  <th className="px-4 py-3">Status</th>
                  {canViewProfiles && <th className="px-5 py-3 text-right">Profile</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {members.map((emp) => (
                  <tr key={emp._id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <Avatar
                          firstName={emp.firstName}
                          lastName={emp.lastName}
                          src={emp.profileImage}
                          size="sm"
                        />
                        <div>
                          <p className="font-semibold text-slate-900">
                            {emp.firstName} {emp.lastName}
                          </p>
                          <p className="text-xs text-slate-500">{emp.userId?.email || '—'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-600">
                      {emp.employeeCode}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700">{emp.designation}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 tabular-nums">
                      {formatDate(emp.joiningDate)}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge status={emp.status} />
                    </td>
                    {canViewProfiles && (
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => navigate(`/employees/${emp._id}`)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                          title="View employee profile"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        title={`Edit ${department.name}`}
        subtitle="Update department metadata, status, or assigned manager"
      >
        <form onSubmit={handleSubmit(onSaveEdit)} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Input
                label="Department Name"
                required
                error={errors.name?.message}
                {...register('name', { required: 'Name is required' })}
              />
            </div>
            <Input label="Code" required {...register('code', { required: 'Code is required' })} />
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
          <Textarea label="Description" {...register('description')} />
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting}>
              Save changes
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

