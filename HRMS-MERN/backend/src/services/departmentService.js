import { Department } from '../models/Department.js';
import { Employee } from '../models/Employee.js';
import { ApiError } from '../utils/ApiError.js';

function generateCodeFromName(name) {
  const cleaned = name
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, '')
    .trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return words.map((w) => w[0]).join('').slice(0, 6);
  }
  return (words[0] || 'DEPT').slice(0, 6);
}

export async function listDepartments(query = {}) {
  const filter = {};
  if (query.search) {
    const regex = new RegExp(query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { code: regex }, { description: regex }];
  }
  if (query.isActive === 'true') filter.isActive = true;
  if (query.isActive === 'false') filter.isActive = false;

  const [departments, counts] = await Promise.all([
    Department.find(filter)
      .populate('headId', 'firstName lastName employeeCode designation profileImage')
      .sort({ name: 1 })
      .lean(),
    Employee.aggregate([
      {
        $group: {
          _id: '$departmentId',
          totalCount: { $sum: 1 },
          activeCount: {
            $sum: {
              $cond: [{ $in: ['$status', ['ACTIVE', 'ON_LEAVE']] }, 1, 0],
            },
          },
        },
      },
    ]),
  ]);

  const countMap = {};
  counts.forEach((c) => {
    if (c._id) countMap[c._id.toString()] = c;
  });

  return departments.map((dept) => {
    const c = countMap[dept._id.toString()] || { totalCount: 0, activeCount: 0 };
    return {
      ...dept,
      employeeCount: c.totalCount,
      activeEmployeeCount: c.activeCount,
    };
  });
}

export async function getDepartmentById(id) {
  const department = await Department.findById(id)
    .populate('headId', 'firstName lastName employeeCode designation profileImage')
    .lean();

  if (!department) {
    throw new ApiError(404, 'Department not found', 'NOT_FOUND');
  }

  const employees = await Employee.find({ departmentId: id })
    .populate('userId', 'email role isActive')
    .populate('managerId', 'firstName lastName employeeCode')
    .sort({ employeeCode: 1 });

  return {
    ...department,
    employeeCount: employees.length,
    employees,
  };
}

export async function createDepartment(payload) {
  if (await Department.exists({ name: new RegExp(`^${payload.name}$`, 'i') })) {
    throw new ApiError(409, 'A department with this name already exists', 'DUPLICATE_DEPARTMENT');
  }

  let code = payload.code || generateCodeFromName(payload.name);
  let suffix = 1;
  while (await Department.exists({ code })) {
    code = `${generateCodeFromName(payload.name).slice(0, 4)}${suffix}`;
    suffix += 1;
  }

  const headId = payload.headId || null;
  if (headId) {
    const head = await Employee.findById(headId);
    if (!head) {
      throw new ApiError(404, 'Assigned department manager not found', 'MANAGER_NOT_FOUND');
    }
  }

  const created = await Department.create({
    name: payload.name,
    code,
    description: payload.description || '',
    headId,
    isActive: payload.isActive !== undefined ? payload.isActive : true,
  });

  await created.populate('headId', 'firstName lastName employeeCode designation profileImage');
  return { ...created.toObject(), employeeCount: 0 };
}

export async function updateDepartment(id, payload) {
  const department = await Department.findById(id);
  if (!department) {
    throw new ApiError(404, 'Department not found', 'NOT_FOUND');
  }

  if (payload.name && payload.name.toLowerCase() !== department.name.toLowerCase()) {
    const dup = await Department.exists({
      name: new RegExp(`^${payload.name}$`, 'i'),
      _id: { $ne: id },
    });
    if (dup) {
      throw new ApiError(409, 'Department name already exists', 'DUPLICATE_DEPARTMENT');
    }
    department.name = payload.name;
  }

  if (payload.code && payload.code.toUpperCase() !== department.code) {
    const dupCode = await Department.exists({
      code: payload.code.toUpperCase(),
      _id: { $ne: id },
    });
    if (dupCode) {
      throw new ApiError(409, 'Department code already exists', 'DUPLICATE_CODE');
    }
    department.code = payload.code.toUpperCase();
  }

  if (payload.description !== undefined) {
    department.description = payload.description;
  }
  if (payload.isActive !== undefined) {
    department.isActive = payload.isActive;
  }
  if (payload.headId !== undefined) {
    if (payload.headId) {
      const head = await Employee.findById(payload.headId);
      if (!head) {
        throw new ApiError(404, 'Assigned department manager not found', 'MANAGER_NOT_FOUND');
      }
      department.headId = head._id;
    } else {
      department.headId = null;
    }
  }

  await department.save();
  await department.populate('headId', 'firstName lastName employeeCode designation profileImage');
  const employeeCount = await Employee.countDocuments({ departmentId: department._id });

  return { ...department.toObject(), employeeCount };
}

export async function deleteOrDeactivateDepartment(id) {
  const department = await Department.findById(id);
  if (!department) {
    throw new ApiError(404, 'Department not found', 'NOT_FOUND');
  }

  const assignedCount = await Employee.countDocuments({ departmentId: id });
  if (assignedCount > 0) {
    department.isActive = false;
    await department.save();
    await department.populate('headId', 'firstName lastName employeeCode designation profileImage');
    return {
      mode: 'DEACTIVATED',
      message: `Department has ${assignedCount} assigned employee(s) and was deactivated instead of deleted.`,
      department: { ...department.toObject(), employeeCount: assignedCount },
    };
  }

  await Department.findByIdAndDelete(id);
  return {
    mode: 'DELETED',
    message: 'Empty department deleted successfully.',
    id,
  };
}

