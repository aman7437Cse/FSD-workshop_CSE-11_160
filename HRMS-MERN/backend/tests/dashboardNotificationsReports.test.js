import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import app from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { seedInitialData } from '../src/seeds/seedData.js';

let adminAgent;
let managerAgent;
let empAgent;

describe('Phase 7 — Role Dashboards, Analytics Reports & Notifications', () => {
  before(async () => {
    await connectDatabase();
    await seedInitialData();

    adminAgent = request.agent(app);
    await adminAgent
      .post('/api/auth/login')
      .send({ email: 'aarav.sharma@peoplecore.io', password: 'Password@123' });

    managerAgent = request.agent(app);
    await managerAgent
      .post('/api/auth/login')
      .send({ email: 'ananya.iyer@peoplecore.io', password: 'Password@123' });

    empAgent = request.agent(app);
    await empAgent
      .post('/api/auth/login')
      .send({ email: 'priya.nair@peoplecore.io', password: 'Password@123' });
  });

  after(async () => {
    await disconnectDatabase();
  });

  it('1. Admin dashboard returns live MongoDB aggregated KPIs and all 5 Recharts datasets', async () => {
    const res = await adminAgent.get('/api/dashboard/summary');
    assert.equal(res.status, 200);
    const d = res.body.data;
    assert.equal(d.role, 'ADMIN');
    assert.equal(d.kpis.totalEmployees, 12);
    assert.equal(d.kpis.departmentCount, 6);
    assert.ok(d.kpis.pendingLeaveRequests >= 2);
    assert.ok(d.charts.attendanceTrends.length === 7);
    assert.equal(d.charts.departmentDistribution.length, 6);
    assert.ok(d.charts.monthlyPayrollExpenses.length >= 1);
    assert.ok(d.charts.employeeGrowth.length >= 1);
    assert.ok(d.charts.leaveStatistics.length >= 1);
  });

  it('2. Manager dashboard returns strictly assigned team metrics, roster, approvals, and calendar', async () => {
    const res = await managerAgent.get('/api/dashboard/summary');
    assert.equal(res.status, 200);
    const d = res.body.data;
    assert.equal(d.role, 'MANAGER');
    assert.equal(d.kpis.totalTeamMembers, 1);
    assert.equal(d.teamRosterToday.length, 1);
    assert.equal(d.teamRosterToday[0].employee.employeeCode, 'EMP-0007');
    assert.equal(d.pendingApprovals.length, 1);
    assert.ok(Array.isArray(d.teamLeaveCalendar));
  });

  it('3. Employee dashboard returns personal attendance, leave balance, payroll, and notifications', async () => {
    const res = await empAgent.get('/api/dashboard/summary');
    assert.equal(res.status, 200);
    const d = res.body.data;
    assert.equal(d.role, 'EMPLOYEE');
    assert.ok(d.monthlyAttendanceSummary.totalWorkHours > 0);
    assert.equal(d.leaveBalance.earned, 15);
    assert.ok(d.recentLeaveApplications.length >= 1);
    assert.ok(d.latestPayroll);
    assert.equal(d.latestPayroll.netPay, 113380);
    assert.ok(d.personalNotifications.length >= 1);
  });

  it('4. Notifications workflow: unread counts, HR announcement broadcast, mark read, and mark all read', async () => {
    // Admin posts HR announcement -> delivered to all active users
    const annRes = await adminAgent.post('/api/notifications/announcements').send({
      title: 'Holiday Schedule 2027',
      message: 'The annual holiday calendar for 2027 is now published.',
    });
    assert.equal(annRes.status, 201);
    assert.equal(annRes.body.data.count, 12);

    // Employee sees the announcement in personal notifications
    const empNotifs = await empAgent.get('/api/notifications');
    assert.equal(empNotifs.status, 200);
    assert.ok(empNotifs.body.data.unreadCount >= 2);
    const firstNotif = empNotifs.body.data.items[0];
    assert.equal(firstNotif.title, 'Holiday Schedule 2027');

    // Mark single notification read
    const readOne = await empAgent.patch(`/api/notifications/${firstNotif._id}/read`);
    assert.equal(readOne.status, 200);
    assert.equal(readOne.body.data.isRead, true);

    // Mark all read
    const readAll = await empAgent.patch('/api/notifications/read-all');
    assert.equal(readAll.status, 200);
    assert.equal(readAll.body.data.unreadCount, 0);
  });

  it('5. Reports endpoints support all 5 report types, CSV export, and enforce RBAC', async () => {
    // Employee blocked from all reports
    const empRep = await empAgent.get('/api/reports/employees');
    assert.equal(empRep.status, 403);

    // Manager blocked from Payroll report (403) but allowed team Employee/Attendance/Leave reports
    const mgrPayRep = await managerAgent.get('/api/reports/payroll');
    assert.equal(mgrPayRep.status, 403);

    const mgrEmpRep = await managerAgent.get('/api/reports/employees');
    assert.equal(mgrEmpRep.status, 200);
    assert.equal(mgrEmpRep.body.data.rows.length, 1);

    // Admin accesses all 5 reports + CSV export
    const [rEmp, rDept, rAtt, rLv, rPay] = await Promise.all([
      adminAgent.get('/api/reports/employees'),
      adminAgent.get('/api/reports/departments'),
      adminAgent.get('/api/reports/attendance'),
      adminAgent.get('/api/reports/leaves'),
      adminAgent.get('/api/reports/payroll'),
    ]);

    assert.equal(rEmp.status, 200);
    assert.equal(rEmp.body.data.rows.length, 12);
    assert.equal(rDept.status, 200);
    assert.equal(rDept.body.data.rows.length, 6);
    assert.equal(rAtt.status, 200);
    assert.equal(rLv.status, 200);
    assert.equal(rPay.status, 200);
    assert.ok(rPay.body.data.totals.net > 0);

    const csvRes = await adminAgent.get('/api/reports/payroll?format=csv');
    assert.equal(csvRes.status, 200);
    assert.match(csvRes.headers['content-type'], /text\/csv/);
    assert.match(csvRes.text, /Employee ID,Name,Department,Period/);
  });
});

