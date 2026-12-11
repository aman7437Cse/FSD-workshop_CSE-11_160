import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Plus } from 'lucide-react';
import { departmentApi } from '../../api/departmentApi';
import { leaveApi } from '../../api/leaveApi';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { LeaveCalendarView } from '../../components/leaves/LeaveCalendarView';
import { LeaveDetailsModal } from '../../components/leaves/LeaveDetailsModal';

function getCurrentMonthYear() {
  const key = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
  }).format(new Date());
  const [y, m] = key.split('-').map(Number);
  return { month: m, year: y };
}

export function LeaveCalendarPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === 'ADMIN';

  const [{ month: initM, year: initY }] = useState(() => getCurrentMonthYear());
  const [month, setMonth] = useState(initM);
  const [year, setYear] = useState(initY);
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [entries, setEntries] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedLeave, setSelectedLeave] = useState(null);

  useEffect(() => {
    if (!isAdmin) return;
    departmentApi
      .list()
      .then((res) => setDepartments(res.data || []))
      .catch(() => {});
  }, [isAdmin]);

  const loadCalendar = useCallback(async () => {
    setLoading(true);
    try {
      const res = await leaveApi.calendar({
        month,
        year,
        departmentId: departmentFilter || undefined,
        status: statusFilter || undefined,
      });
      setEntries(res.data?.entries || []);
    } catch (err) {
      toast.error('Failed to load leave calendar', err.message || 'Please try again.');
    } finally {
      setLoading(false);
    }
  }, [month, year, departmentFilter, statusFilter, toast]);

  useEffect(() => {
    loadCalendar();
  }, [loadCalendar]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link to="/leaves">
            <Button variant="outline" size="sm" icon={ArrowLeft}>
              Leave Dashboard
            </Button>
          </Link>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">Leave Calendar</h1>
            <p className="text-xs text-slate-500">
              Visualize team and organization time-off coverage across the month.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin && (
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              aria-label="Filter department"
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name}
                </option>
              ))}
            </select>
          )}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter status"
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
          >
            <option value="">Approved &amp; Pending</option>
            <option value="APPROVED">Approved Only</option>
            <option value="PENDING">Pending Only</option>
          </select>
          <Link to="/leaves/apply">
            <Button size="sm" icon={Plus}>
              Apply for Leave
            </Button>
          </Link>
        </div>
      </div>

      <Card>
        {loading ? (
          <div className="h-[460px] animate-pulse rounded-xl bg-slate-100" />
        ) : (
          <LeaveCalendarView
            month={month}
            year={year}
            entries={entries}
            onMonthChange={(m, y) => {
              setMonth(m);
              setYear(y);
            }}
            onSelectLeave={setSelectedLeave}
          />
        )}
      </Card>

      <LeaveDetailsModal
        leave={selectedLeave}
        isOpen={Boolean(selectedLeave)}
        onClose={() => setSelectedLeave(null)}
      />
    </div>
  );
}

