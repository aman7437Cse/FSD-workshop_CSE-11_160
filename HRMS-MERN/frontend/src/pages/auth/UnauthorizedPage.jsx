import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ROLE_LABELS } from '../../utils/constants';
import { Button } from '../../components/common/Button';

export function UnauthorizedPage() {
  const { user } = useAuth();

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-600">
        <ShieldAlert className="h-7 w-7" />
      </div>
      <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">
        Access Restricted
      </h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-500">
        Your current role (<span className="font-semibold text-slate-700">{ROLE_LABELS[user?.role] || user?.role}</span>) does not have permission to view this page. Contact an Admin / HR representative if you need elevated access.
      </p>
      <div className="mt-6 flex items-center gap-3">
        <Link to="/dashboard">
          <Button icon={ArrowLeft}>Back to Dashboard</Button>
        </Link>
        <Link to="/settings/profile">
          <Button variant="outline">View My Profile</Button>
        </Link>
      </div>
    </div>
  );
}

