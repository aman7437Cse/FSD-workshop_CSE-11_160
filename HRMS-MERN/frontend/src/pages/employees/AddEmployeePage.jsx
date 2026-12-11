import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowLeft, UserPlus } from 'lucide-react';
import { departmentApi } from '../../api/departmentApi';
import { employeeApi } from '../../api/employeeApi';
import { useToast } from '../../context/ToastContext';
import { EMPLOYEE_STATUSES, EMPLOYMENT_TYPES } from '../../utils/constants';
import { Avatar } from '../../components/common/Avatar';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';

export function AddEmployeePage() {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [departments, setDepartments] = useState([]);
  const [managers, setManagers] = useState([]);
  const [loadingRefs, setLoadingRefs] = useState(true);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      role: 'EMPLOYEE',
      employmentType: 'FULL_TIME',
      status: 'ACTIVE',
      gender: 'PREFER_NOT_TO_SAY',
      joiningDate: new Date().toISOString().slice(0, 10),
      country: 'India',
      basic: 60000,
      hra: 24000,
      allowances: 10000,
      taxDeduction: 9000,
      pfDeduction: 3600,
    },
  });

  const firstNameVal = watch('firstName');
  const lastNameVal = watch('lastName');
  const profileImageVal = watch('profileImage');

  useEffect(() => {
    const loadRefs = async () => {
      try {
        const [deptRes, empRes] = await Promise.all([
          departmentApi.list(),
          employeeApi.list({ limit: 100 }),
        ]);
        const depts = deptRes.data || [];
        setDepartments(depts);
        setManagers(empRes.data || []);
        if (depts.length > 0) {
          setValue('departmentId', depts[0]._id);
        }
      } catch (err) {
        toast.error('Failed to load form options', err.message || 'Could not fetch departments.');
      } finally {
        setLoadingRefs(false);
      }
    };
    loadRefs();
  }, [setValue, toast]);

  const onSubmit = async (values) => {
    try {
      const payload = {
        employeeCode: values.employeeCode?.trim()
          ? values.employeeCode.trim().toUpperCase()
          : undefined,
        firstName: values.firstName.trim(),
        lastName: values.lastName.trim(),
        email: values.email.trim().toLowerCase(),
        password: values.password?.trim() || undefined,
        phone: values.phone.trim(),
        profileImage: values.profileImage?.trim() || '',
        dateOfBirth: values.dateOfBirth || null,
        gender: values.gender,
        address: {
          street: values.street?.trim() || '',
          city: values.city?.trim() || '',
          state: values.state?.trim() || '',
          postalCode: values.postalCode?.trim() || '',
          country: values.country?.trim() || 'India',
        },
        role: values.role,
        departmentId: values.departmentId,
        managerId: values.managerId || null,
        designation: values.designation.trim(),
        employmentType: values.employmentType,
        joiningDate: values.joiningDate,
        status: values.status,
        salaryStructure: {
          basic: Number(values.basic),
          hra: Number(values.hra || 0),
          allowances: Number(values.allowances || 0),
          taxDeduction: Number(values.taxDeduction || 0),
          pfDeduction: Number(values.pfDeduction || 0),
        },
        emergencyContact: {
          name: values.emergencyName?.trim() || '',
          relationship: values.emergencyRelationship?.trim() || '',
          phone: values.emergencyPhone?.trim() || '',
        },
      };

      const res = await employeeApi.create(payload);
      const created = res.data;
      toast.success(
        'Employee created',
        `${created.firstName} ${created.lastName} (${created.employeeCode}) saved to MongoDB.`
      );
      navigate(`/employees/${created._id}`);
    } catch (err) {
      toast.error('Could not create employee', err.message || 'Check all required fields.');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" icon={ArrowLeft} onClick={() => navigate('/employees')}>
            Back
          </Button>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">Add New Employee</h1>
            <p className="text-xs text-slate-500">
              Creates a linked User account and Employee HR profile in MongoDB.
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
        <Card>
          <CardHeader
            title="Personal & Identity Information"
            subtitle="Core identity, login email, and profile image"
          />
          <div className="mt-5 flex items-center gap-4 pb-5 border-b border-slate-100">
            <Avatar
              firstName={firstNameVal || 'N'}
              lastName={lastNameVal || 'E'}
              src={profileImageVal}
              size="lg"
            />
            <div className="flex-1 max-w-md">
              <Input
                label="Profile Image URL"
                placeholder="https://example.com/avatar.jpg (optional)"
                {...register('profileImage')}
              />
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="First Name"
              required
              placeholder="e.g. Siddharth"
              error={errors.firstName?.message}
              {...register('firstName', {
                required: 'First name is required',
                minLength: { value: 2, message: 'At least 2 characters' },
              })}
            />
            <Input
              label="Last Name"
              required
              placeholder="e.g. Rao"
              error={errors.lastName?.message}
              {...register('lastName', { required: 'Last name is required' })}
            />
            <Input
              label="Work Email"
              type="email"
              required
              placeholder="name@peoplecore.io"
              error={errors.email?.message}
              {...register('email', {
                required: 'Work email is required',
                pattern: { value: /^\S+@\S+\.\S+$/, message: 'Invalid email format' },
              })}
            />
            <Input
              label="Initial Login Password"
              type="password"
              placeholder="Min. 8 chars (optional)"
              error={errors.password?.message}
              {...register('password', {
                minLength: { value: 8, message: 'Password must be at least 8 characters' },
              })}
            />
            <Input
              label="Phone Number"
              required
              placeholder="+91 98765 43210"
              error={errors.phone?.message}
              {...register('phone', { required: 'Phone number is required' })}
            />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Date of Birth" type="date" {...register('dateOfBirth')} />
              <Select
                label="Gender"
                options={[
                  { value: 'MALE', label: 'Male' },
                  { value: 'FEMALE', label: 'Female' },
                  { value: 'OTHER', label: 'Other' },
                  { value: 'PREFER_NOT_TO_SAY', label: 'Prefer not to say' },
                ]}
                {...register('gender')}
              />
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Address" subtitle="Residential address details" />
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2 lg:col-span-4">
              <Input label="Street Address" placeholder="House / Apartment, Street" {...register('street')} />
            </div>
            <Input label="City" placeholder="Bengaluru" {...register('city')} />
            <Input label="State" placeholder="Karnataka" {...register('state')} />
            <Input label="Postal Code" placeholder="560001" {...register('postalCode')} />
            <Input label="Country" placeholder="India" {...register('country')} />
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Employment & Reporting Line"
            subtitle="Department assignment, access role, and manager hierarchy"
          />
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Input
              label="Employee ID"
              placeholder="Auto-generated if blank (EMP-0001)"
              error={errors.employeeCode?.message}
              {...register('employeeCode', {
                pattern: {
                  value: /^$|^EMP-\d{4,}$/i,
                  message: 'Must follow EMP-0001 format',
                },
              })}
            />
            <Select
              label="Department"
              required
              disabled={loadingRefs}
              options={departments.map((d) => ({ value: d._id, label: d.name }))}
              error={errors.departmentId?.message}
              {...register('departmentId', { required: 'Department is required' })}
            />
            <Select
              label="Reporting Manager"
              placeholder="None (Executive)"
              disabled={loadingRefs}
              options={managers.map((m) => ({
                value: m._id,
                label: `${m.firstName} ${m.lastName} (${m.designation})`,
              }))}
              {...register('managerId')}
            />
            <Input
              label="Designation"
              required
              placeholder="e.g. Product Engineer"
              error={errors.designation?.message}
              {...register('designation', { required: 'Designation is required' })}
            />
            <Select label="Employment Type" required options={EMPLOYMENT_TYPES} {...register('employmentType')} />
            <Select
              label="System Role"
              required
              options={[
                { value: 'EMPLOYEE', label: 'Employee' },
                { value: 'MANAGER', label: 'Manager' },
                { value: 'ADMIN', label: 'Admin / HR' },
              ]}
              {...register('role')}
            />
            <Input
              label="Joining Date"
              type="date"
              required
              error={errors.joiningDate?.message}
              {...register('joiningDate', { required: 'Joining date is required' })}
            />
            <Select
              label="Employment Status"
              required
              options={EMPLOYEE_STATUSES.map((s) => ({ value: s, label: s.replace('_', ' ') }))}
              {...register('status')}
            />
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Compensation Structure (Monthly INR)"
            subtitle="Base salary components used during payroll generation"
          />
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Input
              label="Basic Pay"
              type="number"
              required
              error={errors.basic?.message}
              {...register('basic', { required: 'Required', min: { value: 0, message: 'Cannot be negative' } })}
            />
            <Input label="HRA" type="number" {...register('hra', { min: 0 })} />
            <Input label="Allowances" type="number" {...register('allowances', { min: 0 })} />
            <Input label="Tax (TDS)" type="number" {...register('taxDeduction', { min: 0 })} />
            <Input label="PF Deduction" type="number" {...register('pfDeduction', { min: 0 })} />
          </div>
        </Card>

        <Card>
          <CardHeader title="Emergency Contact" subtitle="Primary workplace emergency contact" />
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input label="Contact Name" placeholder="Full name" {...register('emergencyName')} />
            <Input label="Relationship" placeholder="e.g. Spouse, Parent" {...register('emergencyRelationship')} />
            <Input label="Phone Number" placeholder="+91 98..." {...register('emergencyPhone')} />
          </div>
        </Card>

        <div className="flex items-center justify-end gap-3">
          <Button variant="outline" onClick={() => navigate('/employees')}>
            Cancel
          </Button>
          <Button type="submit" icon={UserPlus} loading={isSubmitting || loadingRefs}>
            Create Employee
          </Button>
        </div>
      </form>
    </div>
  );
}
