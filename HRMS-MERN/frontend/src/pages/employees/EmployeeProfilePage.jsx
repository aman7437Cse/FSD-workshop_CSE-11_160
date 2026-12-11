import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Calendar,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Shield,
  UserCheck,
} from 'lucide-react';
import { departmentApi } from '../../api/departmentApi';
import { employeeApi } from '../../api/employeeApi';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ROLE_LABELS } from '../../utils/constants';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { Avatar } from '../../components/common/Avatar';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { EmptyState } from '../../components/common/EmptyState';
import { EditEmployeeModal } from './EditEmployeeModal';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'compensation', label: 'Compensation' },
];

export function EmployeeProfilePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === 'ADMIN';

  const [employee, setEmployee] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [managers, setManagers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [activeTab, setActiveTab] = useState('overview');
  const [editOpen, setEditOpen] = useState(false);

  const loadEmployee = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await employeeApi.getById(id);
      setEmployee(res.data);

      if (isAdmin) {
        const [deptRes, empRes] = await Promise.all([
          departmentApi.list(),
          employeeApi.list({ limit: 100 }),
        ]);
        setDepartments(deptRes.data || []);
        setManagers(empRes.data || []);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Unable to load employee profile.');
      toast.error('Error loading profile', err.message || 'Access denied or record not found.');
    } finally {
      setLoading(false);
    }
  }, [id, isAdmin, toast]);

  useEffect(() => {
    loadEmployee();
  }, [loadEmployee]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-9 w-32 rounded-lg bg-slate-200" />
        <div className="h-44 rounded-xl border border-slate-200 bg-white p-6" />
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="h-56 rounded-xl border border-slate-200 bg-white" />
          <div className="h-56 rounded-xl border border-slate-200 bg-white" />
        </div>
      </div>
    );
  }

  if (errorMsg || !employee) {
    return (
      <Card>
        <EmptyState
          title="Unable to view employee profile"
          description={errorMsg || 'The requested employee record does not exist.'}
          action={
            <Button variant="outline" onClick={() => navigate('/employees')}>
              Back to Directory
            </Button>
          }
        />
      </Card>
    );
  }

  const department = employee.departmentId;
  const manager = employee.managerId;
  const s = employee.salaryStructure;
  const gross = s ? (s.basic || 0) + (s.hra || 0) + (s.allowances || 0) : 0;
  const deductions = s ? (s.taxDeduction || 0) + (s.pfDeduction || 0) : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Button variant="outline" size="sm" icon={ArrowLeft} onClick={() => navigate('/employees')}>
          All Employees
        </Button>
        {isAdmin && (
          <Button size="sm" icon={Pencil} onClick={() => setEditOpen(true)}>
            Edit Profile
          </Button>
        )}
      </div>

      <Card>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <Avatar
              firstName={employee.firstName}
              lastName={employee.lastName}
              src={employee.profileImage}
              size="xl"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl font-bold text-slate-900">
                  {employee.firstName} {employee.lastName}
                </h1>
                <Badge status={employee.status} />
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {employee.designation} ·{' '}
                <span className="font-mono text-xs text-slate-500">{employee.employeeCode}</span>
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-slate-400" />
                  {department ? (
                    <Link to={`/departments/${department._id}`} className="hover:text-indigo-600">
                      {department.name}
                    </Link>
                  ) : (
                    'Unassigned'
                  )}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-slate-400" />
                  {employee.userId?.email || '—'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-slate-400" />
                  {employee.phone || '—'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-4 sm:border-t-0 sm:pt-0">
            <div className="rounded-lg border border-slate-200/80 bg-slate-50 px-3.5 py-2 text-center">
              <p className="text-[11px] font-medium text-slate-500">Annual Balance</p>
              <p className="mt-0.5 text-base font-bold text-slate-900 tabular-nums">
                {employee.leaveBalances?.annual ?? 0}d
              </p>
            </div>
            <div className="rounded-lg border border-slate-200/80 bg-slate-50 px-3.5 py-2 text-center">
              <p className="text-[11px] font-medium text-slate-500">Sick Balance</p>
              <p className="mt-0.5 text-base font-bold text-slate-900 tabular-nums">
                {employee.leaveBalances?.sick ?? 0}d
              </p>
            </div>
            <div className="rounded-lg border border-slate-200/80 bg-slate-50 px-3.5 py-2 text-center">
              <p className="text-[11px] font-medium text-slate-500">Casual Balance</p>
              <p className="mt-0.5 text-base font-bold text-slate-900 tabular-nums">
                {employee.leaveBalances?.casual ?? 0}d
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 flex gap-1 overflow-x-auto border-t border-slate-100 pt-3">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === t.id
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </Card>

      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader title="Employment & Personal Details" />
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between border-b border-slate-100 pb-2.5">
                <dt className="flex items-center gap-2 text-slate-500">
                  <Shield className="h-4 w-4 text-slate-400" /> System Role
                </dt>
                <dd className="font-medium text-slate-900">
                  {ROLE_LABELS[employee.userId?.role] || employee.userId?.role || '—'}
                </dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2.5">
                <dt className="flex items-center gap-2 text-slate-500">
                  <Calendar className="h-4 w-4 text-slate-400" /> Joining Date
                </dt>
                <dd className="font-medium text-slate-900">{formatDate(employee.joiningDate)}</dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2.5">
                <dt className="text-slate-500">Date of Birth</dt>
                <dd className="font-medium text-slate-900">
                  {employee.dateOfBirth ? formatDate(employee.dateOfBirth) : '—'}
                </dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2.5">
                <dt className="text-slate-500">Gender</dt>
                <dd className="font-medium text-slate-900">
                  {(employee.gender || 'PREFER_NOT_TO_SAY').replace(/_/g, ' ')}
                </dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2.5">
                <dt className="text-slate-500">Employment Type</dt>
                <dd className="font-medium text-slate-900">
                  {employee.employmentType.replace('_', ' ')}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="flex items-center gap-2 text-slate-500">
                  <UserCheck className="h-4 w-4 text-slate-400" /> Reporting Manager
                </dt>
                <dd className="font-medium text-slate-900">
                  {manager ? (
                    <Link to={`/employees/${manager._id}`} className="text-indigo-600 hover:underline">
                      {manager.firstName} {manager.lastName}
                    </Link>
                  ) : (
                    'Executive Leadership'
                  )}
                </dd>
              </div>
            </dl>
          </Card>

          <Card>
            <CardHeader title="Address & Emergency Contact" />
            <dl className="mt-4 space-y-3 text-sm">
              <div className="border-b border-slate-100 pb-3">
                <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" /> Residential Address
                </dt>
                <dd className="mt-1 text-slate-800">
                  {[
                    employee.address?.street,
                    employee.address?.city,
                    employee.address?.state,
                    employee.address?.postalCode,
                    employee.address?.country,
                  ]
                    .filter(Boolean)
                    .join(', ') || 'Not provided'}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">Emergency Contact</dt>
                <dd className="mt-1 text-slate-800">
                  {employee.emergencyContact?.name
                    ? `${employee.emergencyContact.name} (${employee.emergencyContact.relationship}) · ${employee.emergencyContact.phone}`
                    : 'Not provided'}
                </dd>
              </div>
            </dl>
          </Card>
        </div>
      )}

      {activeTab === 'compensation' && (
        s ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader title="Monthly Salary Structure" subtitle="Gross & statutory deductions" />
              <dl className="mt-4 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Basic Pay</dt>
                  <dd className="font-medium tabular-nums">{formatCurrency(s.basic)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">HRA</dt>
                  <dd className="font-medium tabular-nums">{formatCurrency(s.hra)}</dd>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-2.5">
                  <dt className="text-slate-500">Allowances</dt>
                  <dd className="font-medium tabular-nums">{formatCurrency(s.allowances)}</dd>
                </div>
                <div className="flex justify-between font-semibold text-slate-900">
                  <dt>Gross Monthly Pay</dt>
                  <dd className="tabular-nums">{formatCurrency(gross)}</dd>
                </div>
                <div className="flex justify-between text-rose-600">
                  <dt>Tax &amp; PF Deductions</dt>
                  <dd className="tabular-nums">- {formatCurrency(deductions)}</dd>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-2.5 text-base font-bold text-indigo-700">
                  <dt>Estimated Net Pay</dt>
                  <dd className="tabular-nums">{formatCurrency(Math.max(0, gross - deductions))}</dd>
                </div>
              </dl>
            </Card>

            <Card>
              <CardHeader title="Bank & Payout Details" />
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between border-b border-slate-100 pb-2.5">
                  <dt className="text-slate-500">Bank Name</dt>
                  <dd className="font-medium text-slate-900">
                    {employee.bankDetails?.bankName || '—'}
                  </dd>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-2.5">
                  <dt className="text-slate-500">Account Number</dt>
                  <dd className="font-mono font-medium text-slate-900">
                    {employee.bankDetails?.accountNumberMasked || '—'}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">IFSC / Routing Code</dt>
                  <dd className="font-mono font-medium text-slate-900">
                    {employee.bankDetails?.ifscOrRouting || '—'}
                  </dd>
                </div>
              </dl>
            </Card>
          </div>
        ) : (
          <Card>
            <EmptyState
              title="Compensation Details Restricted"
              description="Salary information is restricted to Admin/HR and the employee themselves."
            />
          </Card>
        )
      )}

      {isAdmin && (
        <EditEmployeeModal
          employee={employee}
          departments={departments}
          managers={managers}
          isOpen={editOpen}
          onClose={() => setEditOpen(false)}
          onSaved={loadEmployee}
        />
      )}
    </div>
  );
}
