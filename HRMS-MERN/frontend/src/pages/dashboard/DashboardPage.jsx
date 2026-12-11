import { useCallback, useEffect, useState } from 'react';
import { dashboardApi } from '../../api/dashboardApi';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/common/Card';
import { EmptyState } from '../../components/common/EmptyState';
import { AdminDashboard } from './AdminDashboard';
import { EmployeeDashboard } from './EmployeeDashboard';
import { ManagerDashboard } from './ManagerDashboard';

export function DashboardPage() {
  const { toast } = useToast();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await dashboardApi.getSummary();
      setSummary(res.data);
    } catch (err) {
      toast.error('Failed to load dashboard', err.message || 'Please refresh the page.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 w-64 rounded-lg bg-slate-200" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((k) => (
            <div key={k} className="h-32 rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="h-80 rounded-xl border border-slate-200 bg-white" />
          <div className="h-80 rounded-xl border border-slate-200 bg-white" />
        </div>
      </div>
    );
  }

  if (!summary) {
    return (
      <Card>
        <EmptyState
          title="Unable to load dashboard"
          description="Could not fetch role-specific metrics from the backend."
        />
      </Card>
    );
  }

  if (summary.role === 'ADMIN') {
    return <AdminDashboard data={summary} onRefresh={loadDashboard} />;
  }
  if (summary.role === 'MANAGER') {
    return <ManagerDashboard data={summary} onRefresh={loadDashboard} />;
  }
  return <EmployeeDashboard data={summary} onRefresh={loadDashboard} />;
}
