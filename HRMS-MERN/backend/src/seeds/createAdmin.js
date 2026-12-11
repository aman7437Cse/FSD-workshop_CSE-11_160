import { ROLES } from '../config/constants.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { Department } from '../models/Department.js';
import { Employee } from '../models/Employee.js';
import { LeavePolicy } from '../models/LeavePolicy.js';
import { User } from '../models/User.js';

/**
 * Bootstraps an initial Admin user, People & HR department, and default leave policy
 * in a clean production database (e.g. MongoDB Atlas) without inserting demo employees.
 *
 * Usage:
 *   ADMIN_EMAIL=admin@company.com ADMIN_PASSWORD=StrongPassword@123 npm run seed:admin
 */
async function bootstrapAdmin() {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  const firstName = (process.env.ADMIN_FIRST_NAME || 'System').trim();
  const lastName = (process.env.ADMIN_LAST_NAME || 'Administrator').trim();

  if (!email || !password || password.length < 8) {
    console.error(
      'ERROR: Provide ADMIN_EMAIL and ADMIN_PASSWORD (min 8 characters) in environment variables.'
    );
    process.exit(1);
  }

  await connectDatabase();

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    console.log(`Admin account already exists for ${email}. No changes made.`);
    await disconnectDatabase();
    return;
  }

  let hrDept = await Department.findOne({ code: 'HR' });
  if (!hrDept) {
    hrDept = await Department.create({
      name: 'People & HR',
      code: 'HR',
      description: 'Human Resources, Operations, and Payroll Administration',
    });
  }

  await LeavePolicy.findOneAndUpdate(
    { key: 'DEFAULT' },
    {
      $setOnInsert: {
        key: 'DEFAULT',
        defaultBalances: { casual: 7, sick: 10, earned: 15 },
        allowPastDates: false,
        maxPastDaysAllowed: 0,
        excludeWeekends: true,
        maxConsecutiveDays: 30,
      },
    },
    { upsert: true }
  );

  const passwordHash = await User.hashPassword(password);
  const user = await User.create({
    email,
    passwordHash,
    role: ROLES.ADMIN,
    isActive: true,
  });

  const empCount = await Employee.countDocuments();
  const employeeCode = `EMP-${String(empCount + 1).padStart(4, '0')}`;

  const employee = await Employee.create({
    userId: user._id,
    employeeCode,
    firstName,
    lastName,
    phone: '+91 00000 00000',
    departmentId: hrDept._id,
    designation: 'HR Administrator',
    employmentType: 'FULL_TIME',
    joiningDate: new Date(),
    status: 'ACTIVE',
  });

  if (!hrDept.headId) {
    hrDept.headId = employee._id;
    await hrDept.save();
  }

  console.log(`Bootstrapped Admin account: ${email} (${employeeCode})`);
  await disconnectDatabase();
}

bootstrapAdmin().catch(async (err) => {
  console.error('Failed to bootstrap Admin account:', err);
  await disconnectDatabase();
  process.exit(1);
});

