import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { employeeApi } from '../../api/employeeApi';
import { useToast } from '../../context/ToastContext';
import { EMPLOYEE_STATUSES, EMPLOYMENT_TYPES } from '../../utils/constants';
import { Modal } from '../../components/common/Modal';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';

export function EditEmployeeModal({ employee, departments = [], managers = [], isOpen, onClose, onSaved }) {
  const { toast } = useToast();
  const [loadingDetail, setLoadingDetail] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm();

  useEffect(() => {
    if (!isOpen || !employee?._id) return;

    let active = true;
    const hydrate = async () => {
      setLoadingDetail(true);
      try {
        const res = await employeeApi.getById(employee._id);
        const emp = res.data;
        if (!active) return;
        reset({
          employeeCode: emp.employeeCode || '',
          firstName: emp.firstName || '',
          lastName: emp.lastName || '',
          email: emp.userId?.email || '',
          phone: emp.phone || '',
          profileImage: emp.profileImage || '',
          dateOfBirth: emp.dateOfBirth ? String(emp.dateOfBirth).slice(0, 10) : '',
          gender: emp.gender || 'PREFER_NOT_TO_SAY',
          street: emp.address?.street || '',
          city: emp.address?.city || '',
          state: emp.address?.state || '',
          postalCode: emp.address?.postalCode || '',
          country: emp.address?.country || 'India',
          departmentId: emp.departmentId?._id || emp.departmentId || '',
          managerId: emp.managerId?._id || emp.managerId || '',
          designation: emp.designation || '',
          employmentType: emp.employmentType || 'FULL_TIME',
          joiningDate: emp.joiningDate ? String(emp.joiningDate).slice(0, 10) : '',
          status: emp.status || 'ACTIVE',
          basic: emp.salaryStructure?.basic ?? 50000,
          hra: emp.salaryStructure?.hra ?? 20000,
          allowances: emp.salaryStructure?.allowances ?? 10000,
          taxDeduction: emp.salaryStructure?.taxDeduction ?? 8000,
          pfDeduction: emp.salaryStructure?.pfDeduction ?? 3000,
        });
      } catch (err) {
        if (active) {
          toast.error('Failed to load employee details', err.message || 'Please try again.');
        }
      } finally {
        if (active) setLoadingDetail(false);
      }
    };

    hydrate();
    return () => {
      active = false;
    };
  }, [isOpen, employee?._id, reset, toast]);

  const onSubmit = async (values) => {
    try {
      const payload = {
        employeeCode: values.employeeCode.trim().toUpperCase(),
        firstName: values.firstName.trim(),
        lastName: values.lastName.trim(),
        email: values.email.trim().toLowerCase(),
        phone: values.phone.trim(),
        profileImage: values.profileImage.trim(),
        dateOfBirth: values.dateOfBirth || null,
        gender: values.gender,
        address: {
          street: values.street.trim(),
          city: values.city.trim(),
          state: values.state.trim(),
          postalCode: values.postalCode.trim(),
          country: values.country.trim() || 'India',
        },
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
      };

      const res = await employeeApi.update(employee._id, payload);
      toast.success('Employee updated', `${values.firstName} ${values.lastName} saved to database.`);
      onSaved?.(res.data);
      onClose();
    } catch (err) {
      toast.error('Update failed', err.message || 'Could not update employee record.');
    }
  };

  if (!employee) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Edit ${employee.firstName} ${employee.lastName}`}
      subtitle={`${employee.employeeCode} · Update identity, assignment, and salary structure`}
      size="lg"
    >
      {loadingDetail ? (
        <div className="space-y-4 py-4 animate-pulse">
          <div className="h-9 rounded-lg bg-slate-100" />
          <div className="h-9 rounded-lg bg-slate-100" />
          <div className="h-24 rounded-lg bg-slate-100" />
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="Employee ID"
              required
              error={errors.employeeCode?.message}
              {...register('employeeCode', { required: 'Employee ID is required' })}
            />
            <Input
              label="First Name"
              required
              error={errors.firstName?.message}
              {...register('firstName', { required: 'First name is required' })}
            />
            <Input
              label="Last Name"
              required
              error={errors.lastName?.message}
              {...register('lastName', { required: 'Last name is required' })}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="Work Email"
              type="email"
              required
              error={errors.email?.message}
              {...register('email', { required: 'Email is required' })}
            />
            <Input
              label="Phone"
              required
              error={errors.phone?.message}
              {...register('phone', { required: 'Phone is required' })}
            />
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input label="Date of Birth" type="date" {...register('dateOfBirth')} />
            <Input label="Joining Date" type="date" required {...register('joiningDate')} />
            <Input
              label="Profile Image URL"
              placeholder="https://..."
              {...register('profileImage')}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Department"
              required
              options={departments.map((d) => ({ value: d._id, label: d.name }))}
              {...register('departmentId', { required: 'Department is required' })}
            />
            <Select
              label="Reporting Manager"
              placeholder="None (Executive)"
              options={managers
                .filter((m) => m._id !== employee._id)
                .map((m) => ({
                  value: m._id,
                  label: `${m.firstName} ${m.lastName} (${m.designation})`,
                }))}
              {...register('managerId')}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="Designation"
              required
              error={errors.designation?.message}
              {...register('designation', { required: 'Designation is required' })}
            />
            <Select label="Employment Type" required options={EMPLOYMENT_TYPES} {...register('employmentType')} />
            <Select
              label="Status"
              required
              options={EMPLOYEE_STATUSES.map((s) => ({ value: s, label: s.replace('_', ' ') }))}
              {...register('status')}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input label="Street" {...register('street')} />
            <Input label="City" {...register('city')} />
            <Input label="State" {...register('state')} />
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Monthly Compensation (INR)
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <Input label="Basic" type="number" required {...register('basic', { required: true, min: 0 })} />
              <Input label="HRA" type="number" {...register('hra', { min: 0 })} />
              <Input label="Allowances" type="number" {...register('allowances', { min: 0 })} />
              <Input label="Tax (TDS)" type="number" {...register('taxDeduction', { min: 0 })} />
              <Input label="PF" type="number" {...register('pfDeduction', { min: 0 })} />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting}>
              Save changes
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
