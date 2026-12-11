import { pathToFileURL } from 'url';
import { ROLES } from '../config/constants.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { Attendance } from '../models/Attendance.js';
import { Department } from '../models/Department.js';
import { Employee } from '../models/Employee.js';
import { Leave } from '../models/Leave.js';
import { LeavePolicy } from '../models/LeavePolicy.js';
import { Notification } from '../models/Notification.js';
import { Payroll } from '../models/Payroll.js';
import { User } from '../models/User.js';
import { calculateWorkingHours, normalizeAttendanceDate, toTimezoneDateKey } from '../utils/attendanceDateUtils.js';

export async function seedInitialData() {
  const existingCount = await User.countDocuments();
  if (existingCount > 0) {
    return { skipped: true };
  }

  const defaultPass = process.env.SEED_DEFAULT_PASSWORD || 'Password@123';
  const passwordHash = await User.hashPassword(defaultPass);

  const [hrDept, engDept, salesDept, prodDept, finDept, csDept] = await Department.create([
    {
      name: 'People & HR',
      code: 'HR',
      description: 'Talent acquisition, people operations, compliance, and payroll administration.',
    },
    {
      name: 'Engineering',
      code: 'ENG',
      description: 'Core platform architecture, web applications, and cloud infrastructure.',
    },
    {
      name: 'Sales & Growth',
      code: 'SLS',
      description: 'Enterprise revenue, account expansion, and go-to-market operations.',
    },
    {
      name: 'Product & Design',
      code: 'PRD',
      description: 'Product strategy, UX research, design systems, and interface craft.',
    },
    {
      name: 'Finance & Legal',
      code: 'FIN',
      description: 'Corporate accounting, FP&A, statutory compliance, and governance.',
    },
    {
      name: 'Customer Success',
      code: 'CS',
      description: 'Customer onboarding, technical support, and enterprise renewals.',
    },
  ]);

  const users = await User.create([
    { email: 'aarav.sharma@peoplecore.io', passwordHash, role: ROLES.ADMIN, isActive: true },
    { email: 'ananya.iyer@peoplecore.io', passwordHash, role: ROLES.MANAGER, isActive: true },
    { email: 'neha.malhotra@peoplecore.io', passwordHash, role: ROLES.MANAGER, isActive: true },
    { email: 'priya.nair@peoplecore.io', passwordHash, role: ROLES.EMPLOYEE, isActive: true },
    { email: 'kabir.choudhary@peoplecore.io', passwordHash, role: ROLES.EMPLOYEE, isActive: true },
    { email: 'rohan.kapoor@peoplecore.io', passwordHash, role: ROLES.MANAGER, isActive: true },
    { email: 'vikram.deshmukh@peoplecore.io', passwordHash, role: ROLES.MANAGER, isActive: true },
    { email: 'siddharth.menon@peoplecore.io', passwordHash, role: ROLES.MANAGER, isActive: true },
    { email: 'kavya.reddy@peoplecore.io', passwordHash, role: ROLES.EMPLOYEE, isActive: true },
    { email: 'meera.krishnan@peoplecore.io', passwordHash, role: ROLES.EMPLOYEE, isActive: true },
    { email: 'zoya.merchant@peoplecore.io', passwordHash, role: ROLES.EMPLOYEE, isActive: true },
    { email: 'ishita.banerjee@peoplecore.io', passwordHash, role: ROLES.EMPLOYEE, isActive: true },
  ]);

  const [
    adminUser,
    engMgrUser,
    salesMgrUser,
    engEmpUser,
    salesEmpUser,
    prodMgrUser,
    finMgrUser,
    csMgrUser,
    prodEmpUser,
    finEmpUser,
    csEmpUser,
    hrEmpUser,
  ] = users;

  const adminEmp = await Employee.create({
    userId: adminUser._id,
    employeeCode: 'EMP-0001',
    firstName: 'Aarav',
    lastName: 'Sharma',
    phone: '+91 98201 11201',
    dateOfBirth: new Date('1989-12-18'),
    gender: 'MALE',
    address: { street: '42 Indiranagar 100ft Rd', city: 'Bengaluru', state: 'Karnataka', postalCode: '560038', country: 'India' },
    departmentId: hrDept._id,
    designation: 'VP of People & HR',
    employmentType: 'FULL_TIME',
    joiningDate: new Date('2023-03-01'),
    salaryStructure: { basic: 115000, hra: 46000, travelAllowance: 6000, otherAllowances: 18000, taxDeduction: 28500, pfDeduction: 6900, otherDeductions: 0 },
  });

  const engMgrEmp = await Employee.create({
    userId: engMgrUser._id,
    employeeCode: 'EMP-0002',
    firstName: 'Ananya',
    lastName: 'Iyer',
    phone: '+91 98450 22310',
    dateOfBirth: new Date('1991-06-14'),
    gender: 'FEMALE',
    address: { street: '18 Koramangala 4th Block', city: 'Bengaluru', state: 'Karnataka', postalCode: '560034', country: 'India' },
    departmentId: engDept._id,
    managerId: adminEmp._id,
    designation: 'Engineering Manager',
    employmentType: 'FULL_TIME',
    joiningDate: new Date('2023-04-15'),
    salaryStructure: { basic: 125000, hra: 50000, travelAllowance: 5000, otherAllowances: 20000, taxDeduction: 32000, pfDeduction: 7500, otherDeductions: 0 },
  });

  const prodMgrEmp = await Employee.create({
    userId: prodMgrUser._id,
    employeeCode: 'EMP-0003',
    firstName: 'Rohan',
    lastName: 'Kapoor',
    phone: '+91 98111 45209',
    dateOfBirth: new Date('1990-12-22'),
    gender: 'MALE',
    address: { street: '7B Golf Course Rd', city: 'Gurugram', state: 'Haryana', postalCode: '122002', country: 'India' },
    departmentId: prodDept._id,
    managerId: adminEmp._id,
    designation: 'Head of Product Design',
    employmentType: 'FULL_TIME',
    joiningDate: new Date('2023-05-10'),
    salaryStructure: { basic: 110000, hra: 44000, travelAllowance: 4000, otherAllowances: 18000, taxDeduction: 26000, pfDeduction: 6600, otherDeductions: 0 },
  });

  const finMgrEmp = await Employee.create({
    userId: finMgrUser._id,
    employeeCode: 'EMP-0004',
    firstName: 'Vikram',
    lastName: 'Deshmukh',
    phone: '+91 98220 77891',
    dateOfBirth: new Date('1987-09-03'),
    gender: 'MALE',
    address: { street: '104 Koregaon Park', city: 'Pune', state: 'Maharashtra', postalCode: '411001', country: 'India' },
    departmentId: finDept._id,
    managerId: adminEmp._id,
    designation: 'Finance Controller',
    employmentType: 'FULL_TIME',
    joiningDate: new Date('2023-06-01'),
    salaryStructure: { basic: 105000, hra: 42000, travelAllowance: 4000, otherAllowances: 16000, taxDeduction: 24500, pfDeduction: 6300, otherDeductions: 0 },
  });

  const salesMgrEmp = await Employee.create({
    userId: salesMgrUser._id,
    employeeCode: 'EMP-0005',
    firstName: 'Neha',
    lastName: 'Malhotra',
    phone: '+91 98109 65321',
    dateOfBirth: new Date('1992-03-27'),
    gender: 'FEMALE',
    address: { street: '19 Bandra West', city: 'Mumbai', state: 'Maharashtra', postalCode: '400050', country: 'India' },
    departmentId: salesDept._id,
    managerId: adminEmp._id,
    designation: 'Director of Enterprise Sales',
    employmentType: 'FULL_TIME',
    joiningDate: new Date('2023-07-18'),
    salaryStructure: { basic: 108000, hra: 43200, travelAllowance: 8000, otherAllowances: 20000, taxDeduction: 27000, pfDeduction: 6480, otherDeductions: 0 },
  });

  const csMgrEmp = await Employee.create({
    userId: csMgrUser._id,
    employeeCode: 'EMP-0006',
    firstName: 'Siddharth',
    lastName: 'Menon',
    phone: '+91 97400 31822',
    dateOfBirth: new Date('1991-12-15'),
    gender: 'MALE',
    address: { street: '88 Panampilly Nagar', city: 'Kochi', state: 'Kerala', postalCode: '682036', country: 'India' },
    departmentId: csDept._id,
    managerId: adminEmp._id,
    designation: 'Head of Customer Success',
    employmentType: 'FULL_TIME',
    joiningDate: new Date('2023-09-05'),
    salaryStructure: { basic: 95000, hra: 38000, travelAllowance: 4000, otherAllowances: 14000, taxDeduction: 21000, pfDeduction: 5700, otherDeductions: 0 },
  });

  const engEmp = await Employee.create({
    userId: engEmpUser._id,
    employeeCode: 'EMP-0007',
    firstName: 'Priya',
    lastName: 'Nair',
    phone: '+91 98861 50412',
    dateOfBirth: new Date('1996-12-14'),
    gender: 'FEMALE',
    address: { street: '24 HSR Layout Sector 2', city: 'Bengaluru', state: 'Karnataka', postalCode: '560102', country: 'India' },
    departmentId: engDept._id,
    managerId: engMgrEmp._id,
    designation: 'Senior Frontend Engineer',
    employmentType: 'FULL_TIME',
    joiningDate: new Date('2024-02-12'),
    salaryStructure: { basic: 82000, hra: 32800, travelAllowance: 4000, otherAllowances: 11000, taxDeduction: 16500, pfDeduction: 4920, otherDeductions: 0 },
  });

  await Employee.create({
    userId: prodEmpUser._id,
    employeeCode: 'EMP-0009',
    firstName: 'Kavya',
    lastName: 'Reddy',
    phone: '+91 98490 67210',
    dateOfBirth: new Date('1997-08-21'),
    gender: 'FEMALE',
    address: { street: '11 Jubilee Hills', city: 'Hyderabad', state: 'Telangana', postalCode: '500033', country: 'India' },
    departmentId: prodDept._id,
    managerId: prodMgrEmp._id,
    designation: 'Senior Product Designer',
    employmentType: 'FULL_TIME',
    joiningDate: new Date('2024-06-03'),
    status: 'ON_LEAVE',
    salaryStructure: { basic: 74000, hra: 29600, travelAllowance: 3000, otherAllowances: 9000, taxDeduction: 13800, pfDeduction: 4440, otherDeductions: 0 },
  });

  await Employee.create({
    userId: hrEmpUser._id,
    employeeCode: 'EMP-0011',
    firstName: 'Ishita',
    lastName: 'Banerjee',
    phone: '+91 98300 44192',
    dateOfBirth: new Date('1995-12-28'),
    gender: 'FEMALE',
    address: { street: '33 Salt Lake Sector V', city: 'Kolkata', state: 'West Bengal', postalCode: '700091', country: 'India' },
    departmentId: hrDept._id,
    managerId: adminEmp._id,
    designation: 'Talent Acquisition Specialist',
    employmentType: 'FULL_TIME',
    joiningDate: new Date('2025-01-15'),
    salaryStructure: { basic: 58000, hra: 23200, travelAllowance: 3000, otherAllowances: 7000, taxDeduction: 9500, pfDeduction: 3480, otherDeductions: 0 },
  });

  const salesEmp = await Employee.create({
    userId: salesEmpUser._id,
    employeeCode: 'EMP-0012',
    firstName: 'Kabir',
    lastName: 'Choudhary',
    phone: '+91 98180 77341',
    dateOfBirth: new Date('1993-02-19'),
    gender: 'MALE',
    address: { street: '120 Vasant Vihar', city: 'New Delhi', state: 'Delhi', postalCode: '110057', country: 'India' },
    departmentId: salesDept._id,
    managerId: salesMgrEmp._id,
    designation: 'Account Executive',
    employmentType: 'FULL_TIME',
    joiningDate: new Date('2025-03-10'),
    salaryStructure: { basic: 65000, hra: 26000, travelAllowance: 6000, otherAllowances: 12000, taxDeduction: 12000, pfDeduction: 3900, otherDeductions: 0 },
  });

  await Employee.create({
    userId: finEmpUser._id,
    employeeCode: 'EMP-0013',
    firstName: 'Meera',
    lastName: 'Krishnan',
    phone: '+91 98401 33920',
    dateOfBirth: new Date('1996-07-04'),
    gender: 'FEMALE',
    address: { street: '15 Adyar Boat Club Rd', city: 'Chennai', state: 'Tamil Nadu', postalCode: '600028', country: 'India' },
    departmentId: finDept._id,
    managerId: finMgrEmp._id,
    designation: 'Senior Financial Analyst',
    employmentType: 'FULL_TIME',
    joiningDate: new Date('2025-06-02'),
    salaryStructure: { basic: 68000, hra: 27200, travelAllowance: 3000, otherAllowances: 9000, taxDeduction: 11800, pfDeduction: 4080, otherDeductions: 0 },
  });

  await Employee.create({
    userId: csEmpUser._id,
    employeeCode: 'EMP-0014',
    firstName: 'Zoya',
    lastName: 'Merchant',
    phone: '+91 98212 88401',
    dateOfBirth: new Date('1998-05-11'),
    gender: 'FEMALE',
    address: { street: '71 Worli Sea Face', city: 'Mumbai', state: 'Maharashtra', postalCode: '400018', country: 'India' },
    departmentId: csDept._id,
    managerId: csMgrEmp._id,
    designation: 'Customer Success Manager',
    employmentType: 'FULL_TIME',
    joiningDate: new Date('2026-10-14'),
    salaryStructure: {
      basic: 62000,
      hra: 24800,
      travelAllowance: 3000,
      otherAllowances: 8000,
      taxDeduction: 10400,
      pfDeduction: 3720,
      otherDeductions: 0,
    },
  });

  hrDept.headId = adminEmp._id;
  engDept.headId = engMgrEmp._id;
  salesDept.headId = salesMgrEmp._id;
  prodDept.headId = prodMgrEmp._id;
  finDept.headId = finMgrEmp._id;
  csDept.headId = csMgrEmp._id;
  await Promise.all([
    hrDept.save(),
    engDept.save(),
    salesDept.save(),
    prodDept.save(),
    finDept.save(),
    csDept.save(),
  ]);

  await LeavePolicy.create({
    key: 'DEFAULT',
    defaultBalances: { casual: 7, sick: 10, earned: 15 },
    allowPastDates: false,
    maxPastDaysAllowed: 0,
    excludeWeekends: true,
    maxConsecutiveDays: 30,
  });

  await Leave.create([
    {
      employeeId: engEmp._id,
      leaveType: 'EARNED',
      startDate: new Date('2026-12-21T00:00:00.000Z'),
      endDate: new Date('2026-12-24T00:00:00.000Z'),
      totalDays: 4,
      reason: 'Year-end family trip to Kerala.',
      status: 'PENDING',
      history: [
        {
          status: 'PENDING',
          actionBy: engEmp._id,
          actionByName: 'Priya Nair',
          role: 'EMPLOYEE',
          comment: 'Leave application submitted',
        },
      ],
    },
    {
      employeeId: salesEmp._id,
      leaveType: 'CASUAL',
      startDate: new Date('2026-12-18T00:00:00.000Z'),
      endDate: new Date('2026-12-19T00:00:00.000Z'),
      totalDays: 1,
      reason: 'Personal relocation tasks.',
      status: 'PENDING',
      history: [
        {
          status: 'PENDING',
          actionBy: salesEmp._id,
          actionByName: 'Kabir Choudhary',
          role: 'EMPLOYEE',
          comment: 'Leave application submitted',
        },
      ],
    },
    {
      employeeId: prodEmpUser ? (await Employee.findOne({ userId: prodEmpUser._id }))._id : engEmp._id,
      leaveType: 'SICK',
      startDate: new Date('2026-12-10T00:00:00.000Z'),
      endDate: new Date('2026-12-11T00:00:00.000Z'),
      totalDays: 2,
      reason: 'Medical rest and recovery.',
      status: 'APPROVED',
      balanceDeducted: true,
      reviewedBy: prodMgrEmp._id,
      reviewedAt: new Date('2026-12-09T10:00:00.000Z'),
      reviewComment: 'Approved. Take care!',
      history: [
        {
          status: 'PENDING',
          actionByName: 'Kavya Reddy',
          role: 'EMPLOYEE',
          comment: 'Leave application submitted',
          timestamp: new Date('2026-12-09T09:00:00.000Z'),
        },
        {
          status: 'APPROVED',
          actionBy: prodMgrEmp._id,
          actionByName: 'Rohan Kapoor',
          role: 'MANAGER',
          comment: 'Approved. Take care!',
          timestamp: new Date('2026-12-09T10:00:00.000Z'),
        },
      ],
    },
  ]);

  await Payroll.create([
    {
      employeeId: engEmp._id,
      month: 11,
      year: 2026,
      payPeriodStart: new Date('2026-11-01T00:00:00.000Z'),
      payPeriodEnd: new Date('2026-11-30T23:59:59.999Z'),
      workingDays: 21,
      presentDays: 21,
      paidLeaveDays: 0,
      unpaidLeaveDays: 0,
      earnings: { basic: 82000, hra: 32800, travelAllowance: 4000, otherAllowances: 11000, bonus: 5000 },
      deductions: { tax: 16500, pf: 4920, unpaidLeaveDeduction: 0, other: 0 },
      salaryStructureSnapshot: {
        basic: 82000,
        hra: 32800,
        travelAllowance: 4000,
        otherAllowances: 11000,
        taxDeduction: 16500,
        pfDeduction: 4920,
        otherDeductions: 0,
      },
      totalAllowances: 52800,
      grossPay: 134800,
      totalDeductions: 21420,
      netPay: 113380,
      status: 'PAID',
      paidAt: new Date('2026-11-30T14:00:00.000Z'),
      paymentReference: 'TXN-PC-202611-007',
      generatedBy: adminUser._id,
    },
    {
      employeeId: adminEmp._id,
      month: 11,
      year: 2026,
      payPeriodStart: new Date('2026-11-01T00:00:00.000Z'),
      payPeriodEnd: new Date('2026-11-30T23:59:59.999Z'),
      workingDays: 21,
      presentDays: 21,
      paidLeaveDays: 0,
      unpaidLeaveDays: 0,
      earnings: { basic: 115000, hra: 46000, travelAllowance: 6000, otherAllowances: 18000, bonus: 0 },
      deductions: { tax: 28500, pf: 6900, unpaidLeaveDeduction: 0, other: 0 },
      salaryStructureSnapshot: {
        basic: 115000,
        hra: 46000,
        travelAllowance: 6000,
        otherAllowances: 18000,
        taxDeduction: 28500,
        pfDeduction: 6900,
        otherDeductions: 0,
      },
      totalAllowances: 70000,
      grossPay: 185000,
      totalDeductions: 35400,
      netPay: 149600,
      status: 'PAID',
      paidAt: new Date('2026-11-30T14:00:00.000Z'),
      paymentReference: 'TXN-PC-202611-001',
      generatedBy: adminUser._id,
    },
    {
      employeeId: engMgrEmp._id,
      month: 11,
      year: 2026,
      payPeriodStart: new Date('2026-11-01T00:00:00.000Z'),
      payPeriodEnd: new Date('2026-11-30T23:59:59.999Z'),
      workingDays: 21,
      presentDays: 21,
      paidLeaveDays: 0,
      unpaidLeaveDays: 0,
      earnings: { basic: 125000, hra: 50000, travelAllowance: 5000, otherAllowances: 20000, bonus: 10000 },
      deductions: { tax: 32000, pf: 7500, unpaidLeaveDeduction: 0, other: 0 },
      salaryStructureSnapshot: {
        basic: 125000,
        hra: 50000,
        travelAllowance: 5000,
        otherAllowances: 20000,
        taxDeduction: 32000,
        pfDeduction: 7500,
        otherDeductions: 0,
      },
      totalAllowances: 85000,
      grossPay: 210000,
      totalDeductions: 39500,
      netPay: 170500,
      status: 'PAID',
      paidAt: new Date('2026-11-30T14:00:00.000Z'),
      paymentReference: 'TXN-PC-202611-002',
      generatedBy: adminUser._id,
    },
  ]);

  // Seed realistic Attendance history relative to current IST date
  const todayKey = toTimezoneDateKey(new Date());
  const todayBase = normalizeAttendanceDate(todayKey);
  const attendanceSeeds = [];

  const allEmps = await Employee.find().sort({ employeeCode: 1 });
  // Past 5 days history for all employees
  for (let offset = 1; offset <= 5; offset += 1) {
    const d = new Date(todayBase.getTime() - offset * 86400000);
    const dk = d.toISOString().slice(0, 10);
    allEmps.forEach((emp, idx) => {
      // Leave one realistic incomplete record on offset 2 for EMP-0005, one HALF_DAY on offset 3 for EMP-0007
      const isLate = (idx + offset) % 5 === 0;
      const isHalfDay = offset === 3 && emp.employeeCode === 'EMP-0007';
      const isIncomplete = offset === 2 && emp.employeeCode === 'EMP-0005';
      const isOnLeave = offset === 1 && emp.employeeCode === 'EMP-0009';

      if (isOnLeave) {
        attendanceSeeds.push({
          employeeId: emp._id,
          date: d,
          checkIn: null,
          checkOut: null,
          workHours: 0,
          status: 'ON_LEAVE',
          notes: 'Approved annual leave',
        });
        return;
      }

      const checkIn = new Date(`${dk}T${isLate ? '10:25:00' : '09:12:00'}+05:30`);
      const checkOut = isIncomplete
        ? null
        : new Date(`${dk}T${isHalfDay ? '12:45:00' : '18:10:00'}+05:30`);
      const workHours = checkOut ? calculateWorkingHours(checkIn, checkOut) : 0;

      attendanceSeeds.push({
        employeeId: emp._id,
        date: d,
        checkIn,
        checkOut,
        workHours,
        status: isHalfDay ? 'HALF_DAY' : isLate ? 'LATE' : 'PRESENT',
        notes: isIncomplete ? 'Forgot to check out' : '',
      });
    });
  }

  // Seed today's attendance for some colleagues (leave EMP-0001 and EMP-0007 open for interactive Check-In)
  allEmps.forEach((emp, idx) => {
    if (emp.employeeCode === 'EMP-0001' || emp.employeeCode === 'EMP-0007') return;
    if (emp.employeeCode === 'EMP-0009') {
      attendanceSeeds.push({
        employeeId: emp._id,
        date: todayBase,
        checkIn: null,
        checkOut: null,
        workHours: 0,
        status: 'ON_LEAVE',
        notes: 'Approved leave',
      });
      return;
    }
    if (emp.employeeCode === 'EMP-0012') return; // Absent/not checked in yet
    const isLate = idx % 4 === 0;
    attendanceSeeds.push({
      employeeId: emp._id,
      date: todayBase,
      checkIn: new Date(`${todayKey}T${isLate ? '10:22:00' : '09:15:00'}+05:30`),
      checkOut: null,
      workHours: 0,
      status: isLate ? 'LATE' : 'PRESENT',
      notes: '',
    });
  });

  await Attendance.insertMany(attendanceSeeds);

  await Notification.create([
    {
      recipientId: adminUser._id,
      type: 'SYSTEM',
      title: 'Q4 Appraisal & Year-End Compliance',
      message: 'Department managers should complete Q4 review notes by December 20, 2026.',
      isRead: false,
    },
    {
      recipientId: adminUser._id,
      type: 'PAYROLL_PAID',
      title: 'November 2026 Payroll Disbursed',
      message: 'Published November salary slips are marked Paid across all departments.',
      isRead: true,
    },
    {
      recipientId: engMgrUser._id,
      type: 'LEAVE_APPLIED',
      title: 'New Leave Request from Priya Nair',
      message: 'Priya Nair requested 4 day(s) of EARNED leave (Dec 21 – Dec 24).',
      isRead: false,
    },
    {
      recipientId: engEmpUser._id,
      type: 'PAYROLL_PAID',
      title: 'November 2026 Payslip Published',
      message: 'Your November 2026 salary slip (INR 1,13,380) is available for PDF download.',
      isRead: false,
    },
  ]);

  return {
    skipped: false,
    users: { adminUser, engMgrUser, salesMgrUser, engEmpUser, salesEmpUser },
    employees: { adminEmp, engMgrEmp, salesMgrEmp, engEmp, salesEmp },
    departments: { hrDept, engDept, salesDept, prodDept, finDept, csDept },
  };
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  connectDatabase()
    .then(seedInitialData)
    .then((res) => {
      console.log('Seed result:', res.skipped ? 'Already seeded' : 'Seeded successfully');
      return disconnectDatabase();
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
