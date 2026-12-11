import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowLeft, CheckCircle2, Mail, Sparkles, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';

export function ForgotPasswordPage() {
  const { forgotPassword } = useAuth();
  const { toast } = useToast();
  const [submittedInfo, setSubmittedInfo] = useState(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm();

  const onSubmit = async ({ email }) => {
    try {
      const res = await forgotPassword(email);
      setSubmittedInfo({
        email,
        devResetToken: res?.devResetToken || null,
      });
      toast.success('Reset requested', `If ${email} exists, recovery instructions were sent.`);
    } catch (err) {
      toast.error('Request failed', err.message || 'Please try again.');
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
            Reset your password
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Enter your work email to receive password recovery instructions
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-sm">
          {submittedInfo ? (
            <div className="py-3 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-900">Check your inbox</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                If an active account exists for{' '}
                <span className="font-medium text-slate-800">{submittedInfo.email}</span>, a secure
                reset token valid for 30 minutes has been generated.
              </p>

              {submittedInfo.devResetToken && (
                <div className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/70 p-3 text-left">
                  <p className="text-[11px] font-semibold text-indigo-900">
                    Development Reset Link
                  </p>
                  <p className="mt-1 break-all font-mono text-[10px] text-indigo-700">
                    Token: {submittedInfo.devResetToken}
                  </p>
                  <Link
                    to={`/reset-password?token=${encodeURIComponent(submittedInfo.devResetToken)}`}
                    className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-800"
                  >
                    Proceed to Reset Password <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}

              <Button
                variant="outline"
                className="mt-5 w-full"
                onClick={() => setSubmittedInfo(null)}
              >
                Try another email
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <Input
                label="Work Email"
                type="email"
                required
                icon={Mail}
                placeholder="name@peoplecore.io"
                error={errors.email?.message}
                {...register('email', {
                  required: 'Email address is required',
                  pattern: { value: /^\S+@\S+\.\S+$/, message: 'Enter a valid email address' },
                })}
              />
              <Button type="submit" loading={isSubmitting} className="w-full" size="lg">
                Send reset instructions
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
