import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import app from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { seedInitialData } from '../src/seeds/seedData.js';

let seeded;
let adminAgent;

describe('Phase 3 — Employee & Department Management CRUD + RBAC', () => {
  before(async () => {
    await connectDatabase();
    seeded = await seedInitialData();
    adminAgent = request.agent(app);
    await adminAgent
      .post('/api/auth/login')
      .send({ email: 'aarav.sharma@peoplecore.io', password: 'Password@123' });
  });

  after(async () => {
    await disconnectDatabase();
  });

  it('1. GET /api/employees supports pagination, search, filtering, and sorting', async () => {
    const page1 = await adminAgent.get('/api/employees?page=1&limit=5&sortBy=employeeCode&sortOrder=asc');
    assert.equal(page1.status, 200);
    assert.equal(page1.body.data.length, 5);
    assert.equal(page1.body.meta.total, 12);
    assert.equal(page1.body.meta.totalPages, 3);

    const searchRes = await adminAgent.get('/api/employees?search=Priya');
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.body.data.length, 1);
    assert.equal(searchRes.body.data[0].employeeCode, 'EMP-0007');

    const deptRes = await adminAgent.get(
      `/api/employees?departmentId=${seeded.departments.engDept._id.toString()}`
    );
    assert.equal(deptRes.status, 200);
    assert.equal(deptRes.body.data.length, 2);
  });

  it('2. POST /api/employees creates User+Employee, rejects duplicate code/email, blocks non-Admin', async () => {
    const empAgent = request.agent(app);
    await empAgent
      .post('/api/auth/login')
      .send({ email: 'priya.nair@peoplecore.io', password: 'Password@123' });

    const forbiddenCreate = await empAgent.post('/api/employees').send({
      email: 'blocked@peoplecore.io',
      firstName: 'Test',
      lastName: 'User',
      phone: '+91 90000 00001',
      departmentId: seeded.departments.engDept._id.toString(),
      designation: 'Engineer',
    });
    assert.equal(forbiddenCreate.status, 403);

    const createRes = await adminAgent.post('/api/employees').send({
      email: 'arjun.verma@peoplecore.io',
      password: 'Password@123',
      firstName: 'Arjun',
      lastName: 'Verma',
      phone: '+91 98990 12345',
      gender: 'MALE',
      dateOfBirth: '1995-04-09',
      departmentId: seeded.departments.engDept._id.toString(),
      managerId: seeded.employees.engMgrEmp._id.toString(),
      designation: 'Backend Systems Engineer',
      salaryStructure: { basic: 78000, hra: 31200, allowances: 14000, taxDeduction: 15200, pfDeduction: 4680 },
    });

    assert.equal(createRes.status, 201);
    assert.match(createRes.body.data.employeeCode, /^EMP-\d{4,}$/);
    assert.equal(createRes.body.data.userId.email, 'arjun.verma@peoplecore.io');

    const dupEmailRes = await adminAgent.post('/api/employees').send({
      email: 'arjun.verma@peoplecore.io',
      firstName: 'Duplicate',
      lastName: 'User',
      phone: '+91 98990 12345',
      departmentId: seeded.departments.engDept._id.toString(),
      designation: 'Backend Engineer',
    });
    assert.equal(dupEmailRes.status, 409);

    // Verify GET & PUT on newly created employee
    const newId = createRes.body.data._id;
    const detailRes = await adminAgent.get(`/api/employees/${newId}`);
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.body.data.salaryStructure.basic, 78000);

    const updateRes = await adminAgent.put(`/api/employees/${newId}`).send({
      designation: 'Staff Backend Engineer',
      salaryStructure: { basic: 90000, hra: 36000, allowances: 15000, taxDeduction: 18000, pfDeduction: 5400 },
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.body.data.designation, 'Staff Backend Engineer');
    assert.equal(updateRes.body.data.salaryStructure.basic, 90000);

    // Permanent delete works when employee has zero historical attendance/leaves/payroll
    const delCleanRes = await adminAgent.delete(`/api/employees/${newId}`);
    assert.equal(delCleanRes.status, 200);
    assert.equal(delCleanRes.body.data.mode, 'DELETED');
  });

  it('3. DELETE /api/employees/:id safely deactivates when related records exist', async () => {
    const empWithLeavesId = seeded.employees.salesEmp._id.toString();
    const res = await adminAgent.delete(`/api/employees/${empWithLeavesId}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.mode, 'DEACTIVATED');
    assert.equal(res.body.data.employee.status, 'TERMINATED');

    const linkedUser = await User.findById(seeded.users.salesEmpUser._id);
    assert.equal(linkedUser.isActive, false);
  });

  it('4. Department CRUD returns counts, member lists, and safely deactivates non-empty depts', async () => {
    const listRes = await adminAgent.get('/api/departments');
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.data.length, 6);
    const eng = listRes.body.data.find((d) => d.code === 'ENG');
    assert.equal(eng.employeeCount, 2);

    const detailRes = await adminAgent.get(`/api/departments/${eng._id}`);
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.body.data.employees.length, 2);

    // Non-empty department should deactivate instead of breaking employee references
    const deactivateDeptRes = await adminAgent.delete(`/api/departments/${eng._id}`);
    assert.equal(deactivateDeptRes.status, 200);
    assert.equal(deactivateDeptRes.body.data.mode, 'DEACTIVATED');
    assert.equal(deactivateDeptRes.body.data.department.isActive, false);

    // Create and permanently delete an empty department
    const createDept = await adminAgent.post('/api/departments').send({
      name: 'Data Science',
      code: 'DATA',
      description: 'Applied ML & Analytics',
      headId: seeded.employees.engMgrEmp._id.toString(),
    });
    assert.equal(createDept.status, 201);
    assert.equal(createDept.body.data.code, 'DATA');

    const updateDept = await adminAgent.put(`/api/departments/${createDept.body.data._id}`).send({
      description: 'Machine Learning, BI & Data Engineering',
    });
    assert.equal(updateDept.status, 200);
    assert.equal(updateDept.body.data.description, 'Machine Learning, BI & Data Engineering');

    const deleteEmpty = await adminAgent.delete(`/api/departments/${createDept.body.data._id}`);
    assert.equal(deleteEmpty.status, 200);
    assert.equal(deleteEmpty.body.data.mode, 'DELETED');
  });
});

