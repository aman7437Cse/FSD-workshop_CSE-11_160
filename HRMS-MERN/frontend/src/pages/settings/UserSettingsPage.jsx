import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { Bell, Building2, KeyRound, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Button } from '../../components/common/Button';
import { Card, CardHeader } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';

function ToggleRow({ label, description, name, register }) {
  return (
    <label className="flex items-center justify-between gap-4 py-3 cursor-pointer">
      <div>
        <p className="text-sm font-medium text-slate-900">{label}</p>
        <p className="text-xs text-slate-500">{description}</p>
      </div>
      <input
        type="checkbox"
        className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
        {...register(name)}
      />
    </label>
  );
}

export function UserSettingsPage() {
  const { changePassword } = useAuth();
  const { toast } = useToast();
  const [userSettings, setUserSettings] = useState({
    companyName: 'PeopleCore Technologies Pvt. Ltd.',
    timezone: 'Asia/Kolkata (IST, UTC+05:30)',
    workdayStart: '09:30',
    lateGraceMinutes: 45,
    emailNotifications: true,
    leaveApprovalAlerts: true,
    payrollPublishAlerts: true,
    weeklyDigest: false,
  });

  const {
    register: regPrefs,
    handleSubmit: handlePrefsSubmit,
    formState: { isSubmitting: savingPrefs },
  } = useForm({
    defaultValues: userSettings,
  });

  const {
    register: regSec,
    handleSubmit: handleSecSubmit,
    watch,
    reset: resetSec,
    formState: { errors: secErrors, isSubmitting: savingSec },
  } = useForm();

  const newPass = watch('newPassword');

  const onSavePrefs = async (values) => {
    await new Promise((res) => setTimeout(res, 200));
    setUserSettings({
      ...values,
      lateGraceMinutes: Number(values.lateGraceMinutes),
    });
    toast.success('Workspace settings saved', 'Organization & notification preferences updated.');
  };

  const onChangePassword = async (values) => {
    try {
      await changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      resetSec();
      toast.success('Password updated', 'Your account password has been changed securely.');
    } catch (err) {
      toast.error('Password change failed', err.message || 'Check your current password.');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            User Settings
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Configure workspace defaults, notification preferences, and account security.
          </p>
        </div>
        <Link to="/settings/profile">
          <Button variant="outline" icon={User}>
            Profile Settings
          </Button>
        </Link>
      </div>

      {/* Workspace & Notification Form */}
      <form onSubmit={handlePrefsSubmit(onSavePrefs)} className="space-y-6">
        <Card>
          <CardHeader
            title="Organization & Attendance Defaults"
            subtitle="Applies to shift calculation and display formats"
            action={<Building2 className="h-4 w-4 text-slate-400" />}
          />
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Organization Name" required {...regPrefs('companyName')} />
            <Select
              label="Default Timezone"
              options={[
                { value: 'Asia/Kolkata (IST, UTC+05:30)', label: 'Asia/Kolkata (IST, UTC+05:30)' },
                { value: 'America/New_York (EST, UTC-05:00)', label: 'America/New_York (EST, UTC-05:00)' },
                { value: 'Europe/London (GMT, UTC+00:00)', label: 'Europe/London (GMT, UTC+00:00)' },
              ]}
              {...regPrefs('timezone')}
            />
            <Input label="Workday Start Time" type="time" {...regPrefs('workdayStart')} />
            <Input
              label="Late Check-In Grace (minutes)"
              type="number"
              {...regPrefs('lateGraceMinutes')}
            />
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Notification Preferences"
            subtitle="Control which events trigger in-app and email alerts"
            action={<Bell className="h-4 w-4 text-slate-400" />}
          />
          <div className="mt-3 divide-y divide-slate-100">
            <ToggleRow
              label="Email Notifications"
              description="Receive copies of critical HR alerts at your work email."
              name="emailNotifications"
              register={regPrefs}
            />
            <ToggleRow
              label="Leave Approval Alerts"
              description="Notify immediately when team members apply or managers review leaves."
              name="leaveApprovalAlerts"
              register={regPrefs}
            />
            <ToggleRow
              label="Payroll Publish Alerts"
              description="Notify when monthly payslips are processed or marked paid."
              name="payrollPublishAlerts"
              register={regPrefs}
            />
            <ToggleRow
              label="Weekly Executive Digest"
              description="Send a Monday morning summary of attendance and headcount trends."
              name="weeklyDigest"
              register={regPrefs}
            />
          </div>
          <div className="mt-4 flex justify-end border-t border-slate-100 pt-4">
            <Button type="submit" loading={savingPrefs}>
              Save Preferences
            </Button>
          </div>
        </Card>
      </form>

      {/* Password & Security */}
      <Card>
        <CardHeader
          title="Password & Account Security"
          subtitle="Update your password regularly to protect employee and payroll records"
          action={<ShieldCheck className="h-4 w-4 text-emerald-600" />}
        />
        <form onSubmit={handleSecSubmit(onChangePassword)} className="mt-5 space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="Current Password"
              type="password"
              required
              icon={KeyRound}
              error={secErrors.currentPassword?.message}
              {...regSec('currentPassword', { required: 'Current password is required' })}
            />
            <Input
              label="New Password"
              type="password"
              required
              error={secErrors.newPassword?.message}
              {...regSec('newPassword', {
                required: 'New password is required',
                minLength: { value: 8, message: 'Minimum 8 characters' },
              })}
            />
            <Input
              label="Confirm New Password"
              type="password"
              required
              error={secErrors.confirmPassword?.message}
              {...regSec('confirmPassword', {
                required: 'Please confirm new password',
                validate: (val) => val === newPass || 'Passwords do not match',
              })}
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit" variant="navy" loading={savingSec}>
              Update Password
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
