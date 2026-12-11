import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowLeft, CheckCircle2, KeyRound, Lock, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { resetPassword } = useAuth();
  const { toast } = useToast();
  const [completed, setCompleted] = useState(false);

  const defaultToken = searchParams.get('token') || '';

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      token: defaultToken,
      newPassword: '',
      confirmPassword: '',
    },
  });

  const newPasswordVal = watch('newPassword');

  const onSubmit = async (values) => {
    try {
      await resetPassword({
        token: values.token.trim(),
        newPassword: values.newPassword,
      });
      setCompleted(true);
      toast.success('Password reset', 'You can now sign in with your new password.');
    } catch (err) {
      toast.error('Reset failed', err.message || 'Invalid or expired reset token.');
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
            Set a new password
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Choose a strong password for your PeopleCore HRMS account
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-sm">
          {completed ? (
            <div className="py-3 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-900">Password updated</h2>
              <p className="mt-1.5 text-xs text-slate-500">
                All previous sessions have been invalidated for your security.
              </p>
              <Button className="mt-6 w-full" onClick={() => navigate('/login')}>
                Continue to Sign in
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <Input
                label="Reset Token"
                required
                icon={KeyRound}
                placeholder="Paste reset token"
                error={errors.token?.message}
                {...register('token', { required: 'Reset token is required' })}
              />
              <Input
                label="New Password"
                type="password"
                required
                icon={Lock}
                placeholder="Minimum 8 characters"
                error={errors.newPassword?.message}
                {...register('newPassword', {
                  required: 'New password is required',
                  minLength: { value: 8, message: 'Must be at least 8 characters' },
                })}
              />
              <Input
                label="Confirm New Password"
                type="password"
                required
                icon={Lock}
                placeholder="Re-enter new password"
                error={errors.confirmPassword?.message}
                {...register('confirmPassword', {
                  required: 'Please confirm your password',
                  validate: (val) => val === newPasswordVal || 'Passwords do not match',
                })}
              />
              <Button type="submit" loading={isSubmitting} className="w-full" size="lg">
                Reset Password
              </Button>
            </form>
          )}
        </div>

        <div className="mt-6 text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to sign in
          </Link>
        </div>
      </div>
    </div>
  );
}

