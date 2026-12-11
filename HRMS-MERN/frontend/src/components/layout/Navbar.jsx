import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  Building2,
  Calendar,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  FileText,
  LogOut,
  Menu,
  Search,
  Settings,
  User,
  Users,
} from 'lucide-react';
import { departmentApi } from '../../api/departmentApi';
import { employeeApi } from '../../api/employeeApi';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { useDebounce } from '../../hooks/useDebounce';
import { ROLE_LABELS, ROUTE_BREADCRUMBS } from '../../utils/constants';
import { Avatar } from '../common/Avatar';

const QUICK_PAGES = [
  { label: 'Main Dashboard', path: '/dashboard' },
  { label: 'Employee Directory', path: '/employees' },
  { label: 'Add Employee', path: '/employees/new' },
  { label: 'Departments', path: '/departments' },
  { label: 'Attendance Dashboard', path: '/attendance' },
  { label: 'Attendance History', path: '/attendance/history' },
  { label: 'Leave Requests', path: '/leaves' },
  { label: 'Apply for Leave', path: '/leaves/apply' },
  { label: 'Leave Approvals', path: '/leaves/approvals' },
  { label: 'Leave Calendar', path: '/leaves/calendar' },
  { label: 'Payroll Dashboard', path: '/payroll' },
  { label: 'Salary Structures', path: '/payroll/structures' },
  { label: 'Salary Slips', path: '/payroll/slips' },
  { label: 'Reports & Analytics', path: '/reports' },
  { label: 'User Settings', path: '/settings' },
  { label: 'Profile Settings', path: '/settings/profile' },
  { label: 'Notifications', path: '/notifications' },
];

function resolveNotificationLink(notif) {
  const model = notif.relatedEntity?.model;
  if (model === 'Leave') return '/leaves';
  if (model === 'Payroll') return '/payroll/slips';
  if (model === 'Attendance') return '/attendance';
  return '/notifications';
}

export function Navbar({ onOpenMobileMenu }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications();

  const [searchQuery, setSearchQuery] = useState('');
  const debouncedQuery = useDebounce(searchQuery, 250);
  const [liveEmployees, setLiveEmployees] = useState([]);
  const [liveDepartments, setLiveDepartments] = useState([]);

  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const searchRef = useRef(null);
  const notifRef = useRef(null);
  const profileRef = useRef(null);

  const [formattedToday] = useState(() =>
    new Date().toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  );

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) setSearchOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const q = debouncedQuery.trim();
    if (!q) {
      setLiveEmployees([]);
      setLiveDepartments([]);
      return;
    }

    const canSearchEmployees = user?.role === 'ADMIN' || user?.role === 'MANAGER';
    Promise.all([
      canSearchEmployees ? employeeApi.list({ search: q, limit: 4 }) : Promise.resolve({ data: [] }),
      departmentApi.list({ search: q }),
    ])
      .then(([eRes, dRes]) => {
        setLiveEmployees(eRes.data || []);
        setLiveDepartments((dRes.data || []).slice(0, 3));
      })
      .catch(() => {});
  }, [debouncedQuery, user?.role]);

  const breadcrumbs = useMemo(() => {
    if (ROUTE_BREADCRUMBS[location.pathname]) {
      return ROUTE_BREADCRUMBS[location.pathname];
    }
    if (location.pathname.startsWith('/employees/') && location.pathname !== '/employees/new') {
      return ['Employees', 'Employee Profile'];
    }
    if (location.pathname.startsWith('/departments/')) {
      return ['Departments', 'Department Details'];
    }
    if (
      location.pathname.startsWith('/leaves/') &&
      !['/leaves/apply', '/leaves/approvals', '/leaves/calendar'].includes(location.pathname)
    ) {
      return ['Leave Management', 'Leave Details'];
    }
    return ['Overview'];
  }, [location.pathname]);

  const matchingPages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return QUICK_PAGES.filter((p) => p.label.toLowerCase().includes(q)).slice(0, 4);
  }, [searchQuery]);

  const handleNavigateSearch = (path) => {
    setSearchOpen(false);
    setSearchQuery('');
    navigate(path);
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-sm sm:px-6 no-print">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-4 w-4" />
        </button>

        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
          <Link to="/dashboard" className="hidden text-slate-400 hover:text-slate-700 sm:inline">
            PeopleCore
          </Link>
          {breadcrumbs.map((crumb, idx) => (
            <span key={crumb} className="flex min-w-0 items-center gap-1.5">
              <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-slate-300 sm:inline" />
              <span
                className={`truncate ${
                  idx === breadcrumbs.length - 1
                    ? 'font-semibold text-slate-900'
                    : 'text-slate-500'
                }`}
              >
                {crumb}
              </span>
            </span>
          ))}
        </nav>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {/* Global Search */}
        <div ref={searchRef} className="relative hidden md:block">
          <div className="relative w-64 lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Search employees, depts, pages..."
              aria-label="Global search"
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/70 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 transition-all focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
            />
          </div>

          {searchOpen && searchQuery.trim() && (
            <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
              <div className="max-h-80 overflow-y-auto p-2">
                {liveEmployees.length === 0 &&
                liveDepartments.length === 0 &&
                matchingPages.length === 0 ? (
                  <p className="px-3 py-6 text-center text-xs text-slate-500">
                    No matching records for &ldquo;{searchQuery}&rdquo;
                  </p>
                ) : (
                  <>
                    {liveEmployees.length > 0 && (
                      <div className="mb-2">
                        <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Employees
                        </p>
                        {liveEmployees.map((emp) => (
                          <button
                            key={emp._id}
                            type="button"
                            onClick={() => handleNavigateSearch(`/employees/${emp._id}`)}
                            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-slate-50"
                          >
                            <Users className="h-3.5 w-3.5 text-indigo-500" />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-medium text-slate-900">
                                {emp.firstName} {emp.lastName}
                              </p>
                              <p className="truncate text-[11px] text-slate-500">
                                {emp.employeeCode} · {emp.designation}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                    {liveDepartments.length > 0 && (
                      <div className="mb-2">
                        <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Departments
                        </p>
                        {liveDepartments.map((dept) => (
                          <button
                            key={dept._id}
                            type="button"
                            onClick={() => handleNavigateSearch(`/departments/${dept._id}`)}
                            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-slate-50"
                          >
                            <Building2 className="h-3.5 w-3.5 text-violet-500" />
                            <span className="text-xs font-medium text-slate-800">
                              {dept.name} ({dept.code})
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                    {matchingPages.length > 0 && (
                      <div>
                        <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Pages
                        </p>
                        {matchingPages.map((p) => (
                          <button
                            key={p.path}
                            type="button"
                            onClick={() => handleNavigateSearch(p.path)}
                            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-slate-50"
                          >
                            <FileText className="h-3.5 w-3.5 text-slate-400" />
                            <span className="text-xs font-medium text-slate-700">{p.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Date Pill */}
        <div className="hidden xl:flex items-center gap-1.5 rounded-lg border border-slate-200/80 bg-slate-50/80 px-2.5 py-1.5 text-xs font-medium text-slate-600">
          <Calendar className="h-3.5 w-3.5 text-slate-400" />
          <span>{formattedToday}</span>
        </div>

        {/* Notification Bell Dropdown */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-semibold text-white tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl sm:w-96">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">Notifications</h4>
                  <p className="text-[11px] text-slate-500">{unreadCount} unread updates</p>
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllAsRead}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                {notifications.length === 0 ? (
                  <p className="px-4 py-8 text-center text-xs text-slate-400">
                    No notifications yet.
                  </p>
                ) : (
                  notifications.slice(0, 6).map((n) => (
                    <button
                      key={n._id}
                      type="button"
                      onClick={() => {
                        if (!n.isRead) markAsRead(n._id);
                        setNotifOpen(false);
                        navigate(resolveNotificationLink(n));
                      }}
                      className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 ${
                        !n.isRead ? 'bg-indigo-50/40' : ''
                      }`}
                    >
                      <span
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                          !n.isRead ? 'bg-indigo-600' : 'bg-slate-200'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-slate-900">{n.title}</p>
                        <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{n.message}</p>
                      </div>
                    </button>
                  ))
                )}
              </div>

              <div className="border-t border-slate-100 bg-slate-50/70 p-2">
                <Link
                  to="/notifications"
                  onClick={() => setNotifOpen(false)}
                  className="block rounded-lg py-1.5 text-center text-xs font-medium text-indigo-600 hover:bg-indigo-50"
                >
                  View notification history
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* User Profile Dropdown */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => setProfileOpen((prev) => !prev)}
            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white py-1 pl-1.5 pr-2.5 transition-colors hover:bg-slate-50"
            aria-label="User menu"
          >
            <Avatar firstName={user?.firstName} lastName={user?.lastName} size="xs" />
            <div className="hidden text-left sm:block">
              <p className="text-xs font-semibold leading-none text-slate-900">
                {user?.firstName} {user?.lastName}
              </p>
              <p className="mt-0.5 text-[10px] leading-none text-slate-500">
                {ROLE_LABELS[user?.role] || user?.role}
              </p>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
              <div className="border-b border-slate-100 px-4 py-3">
                <p className="truncate text-xs font-semibold text-slate-900">
                  {user?.firstName} {user?.lastName}
                </p>
                <p className="truncate text-[11px] text-slate-500">{user?.email}</p>
                <span className="mt-1.5 inline-flex items-center rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                  Verified Role: {ROLE_LABELS[user?.role] || user?.role}
                </span>
              </div>

              <div className="p-1.5">
                {user?.role === 'ADMIN' && (
                  <Link
                    to="/register"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <User className="h-3.5 w-3.5 text-indigo-500" />
                    Provision New User
                  </Link>
                )}
                <Link
                  to="/settings/profile"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <User className="h-3.5 w-3.5 text-slate-400" />
                  Profile Settings
                </Link>
                <Link
                  to="/settings"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Settings className="h-3.5 w-3.5 text-slate-400" />
                  User Settings
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    setProfileOpen(false);
                    await logout();
                    navigate('/login');
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
