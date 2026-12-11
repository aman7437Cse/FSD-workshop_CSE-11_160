export const ROLES = {
  ADMIN: 'ADMIN',
  MANAGER: 'MANAGER',
  EMPLOYEE: 'EMPLOYEE',
};

export const ROLE_LABELS = {
  ADMIN: 'Admin / HR',
  MANAGER: 'Manager',
  EMPLOYEE: 'Employee',
};

export const EMPLOYEE_STATUSES = ['ACTIVE', 'ON_LEAVE', 'RESIGNED', 'TERMINATED'];

export const EMPLOYMENT_TYPES = [
  { value: 'FULL_TIME', label: 'Full-Time' },
  { value: 'PART_TIME', label: 'Part-Time' },
  { value: 'CONTRACT', label: 'Contract' },
  { value: 'INTERN', label: 'Intern' },
];

export const LEAVE_TYPES = [
  { value: 'CASUAL', label: 'Casual Leave', paid: true },
  { value: 'SICK', label: 'Sick Leave', paid: true },
  { value: 'EARNED', label: 'Earned Leave', paid: true },
];

export const STATUS_BADGE_MAP = {
  ACTIVE: { label: 'Active', variant: 'success' },
  ON_LEAVE: { label: 'On Leave', variant: 'warning' },
  RESIGNED: { label: 'Resigned', variant: 'neutral' },
  TERMINATED: { label: 'Terminated', variant: 'danger' },
  PRESENT: { label: 'Present', variant: 'success' },
  LATE: { label: 'Late', variant: 'warning' },
  HALF_DAY: { label: 'Half Day', variant: 'info' },
  ABSENT: { label: 'Absent', variant: 'danger' },
  PENDING: { label: 'Pending', variant: 'warning' },
  APPROVED: { label: 'Approved', variant: 'success' },
  REJECTED: { label: 'Rejected', variant: 'danger' },
  CANCELLED: { label: 'Cancelled', variant: 'neutral' },
  DRAFT: { label: 'Draft', variant: 'neutral' },
  PROCESSED: { label: 'Processed', variant: 'info' },
  PAID: { label: 'Paid', variant: 'success' },
};

export const ROUTE_BREADCRUMBS = {
  '/dashboard': ['Overview'],
  '/employees': ['Employees'],
  '/employees/new': ['Employees', 'Add Employee'],
  '/departments': ['Departments'],
  '/attendance': ['Attendance', 'Dashboard'],
  '/attendance/history': ['Attendance', 'History'],
  '/leaves': ['Leave Management', 'Dashboard'],
  '/leaves/apply': ['Leave Management', 'Apply for Leave'],
  '/leaves/approvals': ['Leave Management', 'Pending Approvals'],
  '/leaves/calendar': ['Leave Management', 'Leave Calendar'],
  '/payroll': ['Payroll', 'Dashboard'],
  '/payroll/structures': ['Payroll', 'Salary Structures'],
  '/payroll/slips': ['Payroll', 'Salary Slips'],
  '/reports': ['Reports'],
  '/settings': ['Settings', 'User Settings'],
  '/settings/profile': ['Settings', 'Profile Settings'],
  '/notifications': ['Notifications'],
};

