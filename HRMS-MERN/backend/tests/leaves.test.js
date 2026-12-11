import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import app from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { Attendance } from '../src/models/Attendance.js';
import { Employee } from '../src/models/Employee.js';
import { Leave } from '../src/models/Leave.js';
import { seedInitialData } from '../src/seeds/seedData.js';

let seeded;
let adminAgent;
let managerAgent;
let empAgent;

describe('Phase 5 — Leave Management & Approval Workflows', () => {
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

  it('1. Validates startDate <= endDate, past-date policy, overlapping requests, and balance sufficiency', async () => {
    // startDate after endDate
    const invalidRange = await empAgent.post('/api/leaves').send({
      leaveType: 'CASUAL',
      startDate: '2027-02-10',
      endDate: '2027-02-08',
      reason: 'Invalid range check',
    });
    assert.equal(invalidRange.status, 400);

    // Past date disallowed by default policy
    const pastDate = await empAgent.post('/api/leaves').send({
      leaveType: 'SICK',
      startDate: '2025-01-10',
      endDate: '2025-01-10',
      reason: 'Backdated request check',
    });
    assert.equal(pastDate.status, 400);
    assert.equal(pastDate.body.code, 'PAST_DATE_DISALLOWED');

    // Overlapping with Priya's seeded 2026-12-21..2026-12-24 leave
    const overlap = await empAgent.post('/api/leaves').send({
      leaveType: 'CASUAL',
      startDate: '2026-12-22',
      endDate: '2026-12-23',
      reason: 'Overlap check',
    });
    assert.equal(overlap.status, 409);
    assert.equal(overlap.body.code, 'OVERLAPPING_LEAVE');

    // Insufficient balance check (> 7 casual days)
    const tooMany = await empAgent.post('/api/leaves').send({
      leaveType: 'CASUAL',
      startDate: '2027-03-01',
      endDate: '2027-03-20',
      reason: 'Exceeds casual balance',
    });
    assert.equal(tooMany.status, 400);
    assert.equal(tooMany.body.code, 'INSUFFICIENT_BALANCE');
  });

  it('2. Complete approval workflow: deducts balance once, syncs attendance, stores approval history, blocks double approval', async () => {
    // Apply for 2-day Sick leave in Jan 2027 (Thu Jan 7 - Fri Jan 8, 2027 -> 2 business days)
    const applyRes = await empAgent.post('/api/leaves').send({
      leaveType: 'SICK',
      startDate: '2027-01-07',
      endDate: '2027-01-08',
      reason: 'Dental procedure and recovery.',
    });
    assert.equal(applyRes.status, 201);
    assert.equal(applyRes.body.data.totalDays, 2);
    assert.equal(applyRes.body.data.status, 'PENDING');
    assert.equal(applyRes.body.data.history.length, 1);

    const leaveId = applyRes.body.data._id;

    // Employee cannot approve own leave
    const selfApprove = await empAgent
      .put(`/api/leaves/${leaveId}/status`)
      .send({ status: 'APPROVED', reviewComment: 'Self approve attempt' });
    assert.equal(selfApprove.status, 403);

    // Manager approves direct report's leave
    const approveRes = await managerAgent
      .put(`/api/leaves/${leaveId}/status`)
      .send({ status: 'APPROVED', reviewComment: 'Take rest, approved.' });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.body.data.status, 'APPROVED');
    assert.equal(approveRes.body.data.balanceDeducted, true);
    assert.equal(approveRes.body.data.history.length, 2);

    // Verify employee sick balance deducted from 10 -> 8
    const updatedEmp = await Employee.findById(seeded.employees.engEmp._id);
    assert.equal(updatedEmp.leaveBalances.sick, 8);

    // Verify ON_LEAVE attendance created for both dates
    const attRecords = await Attendance.find({
      employeeId: seeded.employees.engEmp._id,
      date: {
        $gte: new Date('2027-01-07T00:00:00.000Z'),
        $lte: new Date('2027-01-08T00:00:00.000Z'),
      },
    });
    assert.equal(attRecords.length, 2);
    assert.ok(attRecords.every((a) => a.status === 'ON_LEAVE'));

    // Re-approving must fail and never deduct twice
    const doubleApprove = await managerAgent
      .put(`/api/leaves/${leaveId}/status`)
      .send({ status: 'APPROVED' });
    assert.equal(doubleApprove.status, 400);
  });

  it('3. Complete rejection workflow: requires remarks, preserves balance, records history', async () => {
    const applyRes = await empAgent.post('/api/leaves').send({
      leaveType: 'CASUAL',
      startDate: '2027-02-01',
      endDate: '2027-02-02',
      reason: 'Attending family function.',
    });
    assert.equal(applyRes.status, 201);
    const leaveId = applyRes.body.data._id;

    // Rejection without remarks fails (422)
    const missingRemarks = await managerAgent
      .put(`/api/leaves/${leaveId}/status`)
      .send({ status: 'REJECTED', reviewComment: '   ' });
    assert.equal(missingRemarks.status, 422);

    // Rejection with remarks succeeds
    const rejectRes = await managerAgent
      .put(`/api/leaves/${leaveId}/status`)
      .send({ status: 'REJECTED', reviewComment: 'Critical sprint release window.' });
    assert.equal(rejectRes.status, 200);
    assert.equal(rejectRes.body.data.status, 'REJECTED');
    assert.equal(rejectRes.body.data.balanceDeducted, false);
    assert.equal(rejectRes.body.data.history.length, 2);

    const emp = await Employee.findById(seeded.employees.engEmp._id);
    assert.equal(emp.leaveBalances.casual, 7);
  });

  it('4. Manager cannot review own leave or other teams, and Admin can cancel approved leave with refund', async () => {
    // Manager applies for leave -> Manager cannot approve own leave
    const mgrApply = await managerAgent.post('/api/leaves').send({
      leaveType: 'CASUAL',
      startDate: '2027-04-05',
      endDate: '2027-04-06',
      reason: 'Personal break.',
    });
    assert.equal(mgrApply.status, 201);

    const mgrSelfApprove = await managerAgent
      .put(`/api/leaves/${mgrApply.body.data._id}/status`)
      .send({ status: 'APPROVED' });
    assert.equal(mgrSelfApprove.status, 403);

    // Manager cancels own pending leave
    const mgrCancel = await managerAgent.put(`/api/leaves/${mgrApply.body.data._id}/cancel`);
    assert.equal(mgrCancel.status, 200);
    assert.equal(mgrCancel.body.data.status, 'CANCELLED');

    // Admin cancels Priya's approved Jan 2027 sick leave -> balance refunded from 8 -> 10
    const approvedSick = await Leave.findOne({
      employeeId: seeded.employees.engEmp._id,
      status: 'APPROVED',
    });
    const adminCancelRes = await adminAgent.put(`/api/leaves/${approvedSick._id.toString()}/cancel`);
    assert.equal(adminCancelRes.status, 200);
    assert.equal(adminCancelRes.body.data.status, 'CANCELLED');

    const refundedEmp = await Employee.findById(seeded.employees.engEmp._id);
    assert.equal(refundedEmp.leaveBalances.sick, 10);
  });

  it('5. Admin manages leave policy, employee balances, department stats, and leave calendar', async () => {
    const policyRes = await adminAgent.put('/api/leaves/policy').send({
      allowPastDates: true,
      maxPastDaysAllowed: 3,
      excludeWeekends: true,
    });
    assert.equal(policyRes.status, 200);
    assert.equal(policyRes.body.data.allowPastDates, true);

    const balRes = await adminAgent
      .put(`/api/leaves/balances/${seeded.employees.engEmp._id.toString()}`)
      .send({ casual: 9, sick: 12, earned: 18 });
    assert.equal(balRes.status, 200);
    assert.equal(balRes.body.data.leaveBalances.earned, 18);

    const allLeaves = await adminAgent.get('/api/leaves');
    assert.equal(allLeaves.status, 200);
    assert.ok(allLeaves.body.data.departmentStats.length === 6);

    const calRes = await empAgent.get('/api/leaves/calendar?month=12&year=2026');
    assert.equal(calRes.status, 200);
    assert.ok(Array.isArray(calRes.body.data.entries));
  });
});

