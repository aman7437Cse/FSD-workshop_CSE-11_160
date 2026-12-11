import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Mail, Lock, User, Sparkles, ArrowRight, ShieldCheck, AlertTriangle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';

export function RegisterPage() {
  const { user, isAuthenticated, register: registerAccount } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: { role: 'EMPLOYEE' },
  });

  const passwordVal = watch('password');
  const isAdmin = isAuthenticated && user?.role === 'ADMIN';

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const created = await registerAccount({
        firstName: values.firstName.trim(),
        lastName: values.lastName.trim(),
        email: values.email.trim(),
        password: values.password,
        role: values.role,
        designation: values.designation?.trim() || undefined,
      });
      toast.success(
        'User registered',
        `${created.user.email} provisioned with ${created.user.role} access.`
      );
      reset({ role: 'EMPLOYEE' });
      navigate('/employees');
    } catch (err) {
      const msg = err.message || 'Registration failed.';
      setServerError(msg);
      toast.error('Registration blocked', msg);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
            <Sparkles className="h-5 w-5 text-indigo-400" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
            Register User Account
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Admin-permitted user onboarding &amp; role provisioning
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-sm">
          {!isAdmin ? (
            <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
              <div>
                <p className="font-semibold">Admin / HR Session Required</p>
                <p className="mt-0.5">
                  Account registration is enforced on the backend for Administrators only.{' '}
                  <Link to="/login" className="font-semibold underline">
                    Sign in as Admin
                  </Link>{' '}
                  to provision users.
                </p>
              </div>
            </div>
          ) : (
            <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-800">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>Authenticated as Admin ({user.email})</span>
            </div>
          )}

          {serverError && (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="First Name"
                required
                icon={User}
                placeholder="Priya"
                error={errors.firstName?.message}
                {...register('firstName', {
                  required: 'First name is required',
                  minLength: { value: 2, message: 'At least 2 characters' },
                })}
              />
              <Input
                label="Last Name"
                required
                placeholder="Nair"
                error={errors.lastName?.message}
                {...register('lastName', { required: 'Last name is required' })}
              />
            </div>

            <Input
              label="Work Email"
              type="email"
              required
              icon={Mail}
              placeholder="priya.nair@peoplecore.io"
              error={errors.email?.message}
              {...register('email', {
                required: 'Work email is required',
                pattern: { value: /^\S+@\S+\.\S+$/, message: 'Enter a valid email address' },
              })}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select
                label="Workspace Role"
                required
                options={[
                  { value: 'EMPLOYEE', label: 'Employee' },
                  { value: 'MANAGER', label: 'Manager' },
                  { value: 'ADMIN', label: 'Admin / HR' },
                ]}
                {...register('role')}
              />
              <Input
                label="Designation"
                placeholder="e.g. Software Engineer"
                {...register('designation')}
              />
            </div>

            <Input
              label="Initial Password"
              type="password"
              required
              icon={Lock}
              placeholder="Min. 8 characters"
              error={errors.password?.message}
              {...register('password', {
                required: 'Password is required',
                minLength: { value: 8, message: 'Must be at least 8 characters' },
              })}
            />

            <Input
              label="Confirm Password"
              type="password"
              required
              icon={Lock}
              placeholder="Re-enter password"
              error={errors.confirmPassword?.message}
              {...register('confirmPassword', {
                required: 'Please confirm password',
                validate: (val) => val === passwordVal || 'Passwords do not match',
              })}
            />

            <Button type="submit" loading={isSubmitting} className="w-full" size="lg">
              Provision User Account
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>
        </div>

        <p className="mt-6 text-center text-xs text-slate-500">
          <Link to={isAuthenticated ? '/dashboard' : '/login'} className="font-semibold text-indigo-600 hover:text-indigo-700">
            {isAuthenticated ? 'Back to Dashboard' : 'Back to Sign in'}
          </Link>
        </p>
      </div>
    </div>
  );
}
