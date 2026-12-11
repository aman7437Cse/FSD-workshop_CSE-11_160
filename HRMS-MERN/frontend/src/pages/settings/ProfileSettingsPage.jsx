import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowLeft, Save } from 'lucide-react';
import axiosInstance from '../../api/axiosInstance';
import { employeeApi } from '../../api/employeeApi';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ROLE_LABELS } from '../../utils/constants';
import { Avatar } from '../../components/common/Avatar';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { Input } from '../../components/common/Input';

export function ProfileSettingsPage() {
  const { user, updateSessionUser } = useAuth();
  const { toast } = useToast();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm();

  useEffect(() => {
    employeeApi
      .getMe()
      .then((res) => {
        const emp = res.data;
        setProfile(emp);
        reset({
          firstName: emp.firstName || '',
          lastName: emp.lastName || '',
          phone: emp.phone || '',
          profileImage: emp.profileImage || '',
          street: emp.address?.street || '',
          city: emp.address?.city || '',
          state: emp.address?.state || '',
          postalCode: emp.address?.postalCode || '',
          emergencyName: emp.emergencyContact?.name || '',
          emergencyRelationship: emp.emergencyContact?.relationship || '',
          emergencyPhone: emp.emergencyContact?.phone || '',
        });
      })
      .catch((err) => {
        toast.error('Failed to load profile', err.message);
      })
      .finally(() => setLoading(false));
  }, [reset, toast]);

  const onSubmit = async (values) => {
    try {
      const res = await axiosInstance.patch('/employees/me', {
        firstName: values.firstName.trim(),
        lastName: values.lastName.trim(),
        phone: values.phone.trim(),
        profileImage: values.profileImage.trim(),
        address: {
          street: values.street.trim(),
          city: values.city.trim(),
          state: values.state.trim(),
          postalCode: values.postalCode.trim(),
        },
        emergencyContact: {
          name: values.emergencyName.trim(),
          relationship: values.emergencyRelationship.trim(),
          phone: values.emergencyPhone.trim(),
        },
      });
      setProfile(res.data);
      updateSessionUser({
        firstName: res.data.firstName,
        lastName: res.data.lastName,
      });
      toast.success('Profile updated', 'Personal details saved to MongoDB.');
    } catch (err) {
      toast.error('Save failed', err.message || 'Could not update profile.');
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl space-y-6 animate-pulse">
        <div className="h-28 rounded-xl border border-slate-200 bg-white" />
        <div className="h-64 rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-3">
        <Link to="/settings">
          <Button variant="outline" size="sm" icon={ArrowLeft}>
            User Settings
          </Button>
        </Link>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Profile Settings</h1>
          <p className="text-xs text-slate-500">
            Manage your personal contact information and emergency contact details.
          </p>
        </div>
      </div>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Avatar
              firstName={profile?.firstName || user?.firstName}
              lastName={profile?.lastName || user?.lastName}
              src={profile?.profileImage}
              size="xl"
            />
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg font-bold text-slate-900">
                  {profile?.firstName} {profile?.lastName}
                </h2>
                <Badge label={ROLE_LABELS[user?.role] || user?.role} variant="info" />
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {profile?.employeeCode} · {profile?.designation} ·{' '}
                {profile?.departmentId?.name || 'PeopleCore'}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">{user?.email}</p>
            </div>
          </div>
        </div>
      </Card>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
        <Card>
          <CardHeader title="Personal Details" />
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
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
            <Input
              label="Phone Number"
              required
              error={errors.phone?.message}
              {...register('phone', { required: 'Phone is required' })}
            />
            <Input label="Profile Image URL" placeholder="https://..." {...register('profileImage')} />
          </div>
        </Card>

        <Card>
          <CardHeader title="Residential Address" />
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Input label="Street Address" {...register('street')} />
            </div>
            <Input label="City" {...register('city')} />
            <div className="grid grid-cols-2 gap-4">
              <Input label="State" {...register('state')} />
              <Input label="Postal Code" {...register('postalCode')} />
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Emergency Contact" />
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input label="Contact Name" {...register('emergencyName')} />
            <Input label="Relationship" {...register('emergencyRelationship')} />
            <Input label="Emergency Phone" {...register('emergencyPhone')} />
          </div>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" icon={Save} loading={isSubmitting}>
            Save Profile Changes
          </Button>
        </div>
      </form>
    </div>
  );
}
