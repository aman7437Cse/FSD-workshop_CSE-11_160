import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import app from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { Attendance } from '../src/models/Attendance.js';
import { seedInitialData } from '../src/seeds/seedData.js';
import { calculateWorkingHours, toTimezoneDateKey } from '../src/utils/attendanceDateUtils.js';

let seeded;
let adminAgent;
let managerAgent;
let empAgent;

describe('Phase 4 — Attendance Management & Timezone Handling', () => {
  before(async () => {
    await connectDatabase();
    seeded = await seedInitialData();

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

  it('1. Prevents checkout without check-in (400 Bad Request)', async () => {
    const res = await empAgent.post('/api/attendance/checkout').send({});
    assert.equal(res.status, 400);
    assert.equal(res.body.code, 'CHECKIN_REQUIRED');
  });

  it('2. Employee check-in stores real timestamp, prevents duplicate check-in (409), and calculates real workHours on checkout', async () => {
    const checkInRes = await empAgent.post('/api/attendance/checkin').send({ notes: 'Morning shift' });
    assert.equal(checkInRes.status, 201);
    assert.ok(checkInRes.body.data.checkIn);
    assert.equal(checkInRes.body.data.workHours, 0);

    // Duplicate check-in blocked
    const dupRes = await empAgent.post('/api/attendance/checkin').send({});
    assert.equal(dupRes.status, 409);
    assert.equal(dupRes.body.code, 'DUPLICATE_CHECKIN');

    // Checkout after 2.5 hours -> HALF_DAY with dynamically computed hours
    const checkInTime = new Date(checkInRes.body.data.checkIn);
    const twoAndHalfHoursLater = new Date(checkInTime.getTime() + 2.5 * 3600 * 1000);
    const checkOutRes = await empAgent
      .post('/api/attendance/checkout')
      .send({ timestamp: twoAndHalfHoursLater.toISOString() });

    assert.equal(checkOutRes.status, 200);
    assert.equal(checkOutRes.body.data.workHours, 2.5);
    assert.equal(checkOutRes.body.data.status, 'HALF_DAY');

    // Duplicate checkout blocked
    const dupCheckout = await empAgent.post('/api/attendance/checkout').send({});
    assert.equal(dupCheckout.status, 409);
    assert.equal(dupCheckout.body.code, 'DUPLICATE_CHECKOUT');
  });

  it('3. Asia/Kolkata timezone boundary maps 00:30 IST (19:00 UTC prev day) to the IST calendar day and detects LATE status', async () => {
    // 2026-12-01 00:30 IST = 2026-11-30 19:00 UTC
    const earlyMorningIst = new Date('2026-12-01T00:30:00+05:30');
    assert.equal(toTimezoneDateKey(earlyMorningIst), '2026-12-01');

    const checkInRes = await adminAgent.post('/api/attendance/checkin').send({
      timestamp: '2026-12-01T10:30:00+05:30',
      notes: 'Late arrival test',
    });
    assert.equal(checkInRes.status, 201);
    assert.equal(checkInRes.body.data.dateKey, '2026-12-01');
    assert.equal(checkInRes.body.data.status, 'LATE');

    const checkOutRes = await adminAgent.post('/api/attendance/checkout').send({
      timestamp: '2026-12-01T19:00:00+05:30',
    });
    assert.equal(checkOutRes.status, 200);
    assert.equal(checkOutRes.body.data.workHours, 8.5);
    assert.equal(checkOutRes.body.data.status, 'LATE');
    assert.equal(calculateWorkingHours('2026-12-01T10:30:00+05:30', '2026-12-01T19:00:00+05:30'), 8.5);
  });

  it('4. Handles incomplete past attendance records and returns monthly summary', async () => {
    const myRes = await empAgent.get('/api/attendance/my');
    assert.equal(myRes.status, 200);
    assert.ok(myRes.body.data.today);
    assert.ok(myRes.body.data.summary.totalWorkHours > 0);
    assert.ok(Array.isArray(myRes.body.data.calendarRecords));

    // Admin filters incomplete records (EMP-0005 seeded with missing checkout)
    const incRes = await adminAgent.get('/api/attendance?incompleteOnly=true');
    assert.equal(incRes.status, 200);
    assert.ok(incRes.body.data.items.some((r) => r.isIncomplete === true));
  });

  it('5. Enforces RBAC on attendance endpoints and monthly reports', async () => {
    // Employee blocked from org attendance & monthly reports
    const empAll = await empAgent.get('/api/attendance');
    assert.equal(empAll.status, 403);

    const empReport = await empAgent.get('/api/attendance/reports/monthly');
    assert.equal(empReport.status, 403);

    // Employee blocked from another employee's attendance record
    const otherRecord = await Attendance.findOne({ employeeId: seeded.employees.salesEmp._id });
    const otherAttRes = await empAgent.get(`/api/attendance/${otherRecord._id.toString()}`);
    assert.equal(otherAttRes.status, 403);

    // Manager sees strictly direct reports (EMP-0007 Priya Nair)
    const mgrAtt = await managerAgent.get('/api/attendance');
    assert.equal(mgrAtt.status, 200);
    assert.ok(
      mgrAtt.body.data.items.every(
        (r) => r.employeeId._id === seeded.employees.engEmp._id.toString()
      )
    );

    // Admin filters by department & fetches monthly report JSON + CSV
    const adminDeptAtt = await adminAgent.get(
      `/api/attendance?departmentId=${seeded.departments.engDept._id.toString()}`
    );
    assert.equal(adminDeptAtt.status, 200);
    assert.ok(adminDeptAtt.body.data.items.length > 0);

    const reportJson = await adminAgent.get('/api/attendance/reports/monthly');
    assert.equal(reportJson.status, 200);
    assert.equal(reportJson.body.data.employeeRows.length, 12);

    const reportCsv = await adminAgent.get('/api/attendance/reports/monthly?format=csv');
    assert.equal(reportCsv.status, 200);
    assert.match(reportCsv.headers['content-type'], /text\/csv/);
    assert.match(reportCsv.text, /Employee ID,Name,Department/);
  });
});

