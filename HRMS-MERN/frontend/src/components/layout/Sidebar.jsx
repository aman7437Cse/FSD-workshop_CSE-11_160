import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Building2,
  Clock,
  CalendarOff,
  Wallet,
  BarChart3,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ROLE_LABELS } from '../../utils/constants';
import { Avatar } from '../common/Avatar';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, roles: ['ADMIN', 'MANAGER', 'EMPLOYEE'] },
  { to: '/employees', label: 'Employees', icon: Users, roles: ['ADMIN', 'MANAGER'] },
  { to: '/departments', label: 'Departments', icon: Building2, roles: ['ADMIN', 'MANAGER', 'EMPLOYEE'] },
  { to: '/attendance', label: 'Attendance', icon: Clock, roles: ['ADMIN', 'MANAGER', 'EMPLOYEE'] },
  { to: '/leaves', label: 'Leave Management', icon: CalendarOff, roles: ['ADMIN', 'MANAGER', 'EMPLOYEE'] },
  { to: '/payroll', label: 'Payroll', icon: Wallet, roles: ['ADMIN'] },
  { to: '/payroll/slips', label: 'Salary Slips', icon: Wallet, roles: ['MANAGER', 'EMPLOYEE'] },
  { to: '/reports', label: 'Reports', icon: BarChart3, roles: ['ADMIN', 'MANAGER'] },
  { to: '/settings', label: 'Settings', icon: Settings, roles: ['ADMIN', 'MANAGER', 'EMPLOYEE'] },
];

export function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }) {
  const { user } = useAuth();
  const visibleNavItems = NAV_ITEMS.filter(
    (item) => !item.roles || item.roles.includes(user?.role)
  );

  const navContent = (isMobile = false) => {
    const isCompact = !isMobile && collapsed;

    return (
      <div className="flex h-full flex-col bg-white border-r border-slate-200/80">
        {/* Brand Header */}
        <div
          className={`flex h-16 items-center border-b border-slate-100 px-4 ${
            isCompact ? 'justify-center' : 'justify-between'
          }`}
        >
          <NavLink
            to="/dashboard"
            onClick={isMobile ? onCloseMobile : undefined}
            className="flex items-center gap-2.5 overflow-hidden"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white shadow-xs">
              <Sparkles className="h-4 w-4 text-indigo-400" />
            </div>
            {!isCompact && (
              <div className="min-w-0">
                <span className="block truncate text-sm font-bold tracking-tight text-slate-900">
                  PeopleCore
                </span>
                <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-400">
                  Enterprise HRMS
                </span>
              </div>
            )}
          </NavLink>

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Close sidebar"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            !isCompact && (
              <button
                type="button"
                onClick={onToggleCollapse}
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            )
          )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
          {!isCompact && (
            <p className="mb-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Workspace
            </p>
          )}
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={isMobile ? onCloseMobile : undefined}
                title={isCompact ? item.label : undefined}
                className={({ isActive }) =>
                  `group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-150 ${
                    isCompact ? 'justify-center px-2' : ''
                  } ${
                    isActive
                      ? 'bg-indigo-50/90 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-indigo-600" />
                    )}
                    <Icon
                      className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                        isActive ? 'text-indigo-600' : 'text-slate-400 group-hover:text-slate-700'
                      }`}
                    />
                    {!isCompact && <span className="truncate">{item.label}</span>}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Expand button when collapsed */}
        {isCompact && (
          <div className="flex justify-center border-t border-slate-100 py-2.5">
            <button
              type="button"
              onClick={onToggleCollapse}
              className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              title="Expand sidebar"
              aria-label="Expand sidebar"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* User Footer Card */}
        <div className="border-t border-slate-100 p-3">
          <NavLink
            to="/settings/profile"
            onClick={isMobile ? onCloseMobile : undefined}
            className={`flex items-center gap-2.5 rounded-lg p-2 transition-colors hover:bg-slate-50 ${
              isCompact ? 'justify-center' : ''
            }`}
          >
            <Avatar firstName={user?.firstName} lastName={user?.lastName} size="sm" />
            {!isCompact && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-slate-900">
                  {user?.firstName} {user?.lastName}
                </p>
                <p className="truncate text-[11px] text-slate-500">
                  {ROLE_LABELS[user?.role] || user?.role}
                </p>
              </div>
            )}
          </NavLink>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 transition-all duration-200 ease-out lg:block ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{navContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 h-full w-64 shadow-xl">{navContent(true)}</aside>
        </div>
      )}
    </>
  );
}

