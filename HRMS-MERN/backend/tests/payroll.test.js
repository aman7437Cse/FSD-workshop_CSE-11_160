import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import app from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { Payroll } from '../src/models/Payroll.js';
import { seedInitialData } from '../src/seeds/seedData.js';
import { computePayrollBreakdown } from '../src/services/payrollService.js';

let seeded;
let adminAgent;
let managerAgent;
let empAgent;

describe('Phase 6 — Payroll Calculations, Permissions & PDF Generation', () => {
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

  it('1. Server-side formula calculates Gross = Basic + Allowances and Net = Gross - Deductions', () => {
    const res = computePayrollBreakdown(
      {
        basic: 80000,
        hra: 32000,
        travelAllowance: 4000,
        otherAllowances: 6000,
        taxDeduction: 15000,
        pfDeduction: 4800,
        otherDeductions: 1200,
      },
      { bonus: 5000, otherDeduction: 500 }
    );

    assert.equal(res.totalAllowances, 47000);
    assert.equal(res.grossPay, 127000);
    assert.equal(res.totalDeductions, 21500);
    assert.equal(res.netPay, 105500);
  });

  it('2. Admin updates salary structure, generates payroll, stores snapshot, and prevents duplicates', async () => {
    const empId = seeded.employees.engEmp._id.toString();

    // Update salary structure
    const structRes = await adminAgent.put(`/api/payroll/salary-structure/${empId}`).send({
      basic: 90000,
      hra: 36000,
      travelAllowance: 5000,
      otherAllowances: 9000,
      taxDeduction: 18000,
      pfDeduction: 5400,
      otherDeductions: 600,
    });
    assert.equal(structRes.status, 200);
    assert.equal(structRes.body.data.computed.grossPay, 140000);
    assert.equal(structRes.body.data.computed.totalDeductions, 24000);
    assert.equal(structRes.body.data.computed.netPay, 116000);

    // Generate December 2026 payroll for all active staff
    const genRes = await adminAgent.post('/api/payroll/generate').send({ month: 12, year: 2026 });
    assert.equal(genRes.status, 201);
    assert.equal(genRes.body.data.generatedCount, 12);
    assert.equal(genRes.body.data.skippedCount, 0);

    const priyaDec = genRes.body.data.records.find(
      (r) => r.employeeId._id === empId
    );
    assert.ok(priyaDec);
    assert.equal(priyaDec.grossPay, 140000);
    assert.equal(priyaDec.netPay, 116000);
    assert.equal(priyaDec.isIllustrativeCalculation, true);
    assert.equal(priyaDec.salaryStructureSnapshot.basic, 90000);
    assert.equal(priyaDec.status, 'DRAFT');

    // Duplicate generation for December 2026 skips all 12 cleanly
    const dupGenRes = await adminAgent.post('/api/payroll/generate').send({ month: 12, year: 2026 });
    assert.equal(dupGenRes.status, 201);
    assert.equal(dupGenRes.body.data.generatedCount, 0);
    assert.equal(dupGenRes.body.data.skippedCount, 12);
  });

  it('3. Admin can adjust DRAFT bonus and publish/mark PAID; historical snapshot stays immutable', async () => {
    const priyaDec = await Payroll.findOne({
      employeeId: seeded.employees.engEmp._id,
      month: 12,
      year: 2026,
    });

    // Add bonus while DRAFT -> Gross 145000, Net 121000
    const editRes = await adminAgent.put(`/api/payroll/${priyaDec._id.toString()}`).send({
      bonus: 5000,
      status: 'PROCESSED',
    });
    assert.equal(editRes.status, 200);
    assert.equal(editRes.body.data.grossPay, 145000);
    assert.equal(editRes.body.data.netPay, 121000);
    assert.equal(editRes.body.data.status, 'PROCESSED');

    // Verify seeded Nov 2026 payslip was NOT altered by the Dec salary structure update
    const priyaNov = await Payroll.findOne({
      employeeId: seeded.employees.engEmp._id,
      month: 11,
      year: 2026,
    });
    assert.equal(priyaNov.earnings.basic, 82000);
    assert.equal(priyaNov.netPay, 113380);
  });

  it('4. Enforces strict RBAC: Employee and Manager cannot access Admin routes or others’ payroll', async () => {
    const empAll = await empAgent.get('/api/payroll');
    assert.equal(empAll.status, 403);

    const mgrAll = await managerAgent.get('/api/payroll');
    assert.equal(mgrAll.status, 403);

    const empGen = await empAgent.post('/api/payroll/generate').send({ month: 1, year: 2027 });
    assert.equal(empGen.status, 403);

    const empStruct = await empAgent
      .put(`/api/payroll/salary-structure/${seeded.employees.engEmp._id.toString()}`)
      .send({ basic: 500000 });
    assert.equal(empStruct.status, 403);

    // Employee cannot view Admin's payroll or PDF slip
    const adminPayroll = await Payroll.findOne({
      employeeId: seeded.employees.adminEmp._id,
      month: 11,
      year: 2026,
    });
    const otherView = await empAgent.get(`/api/payroll/${adminPayroll._id.toString()}`);
    assert.equal(otherView.status, 403);

    const otherSlip = await empAgent.get(`/api/payroll/${adminPayroll._id.toString()}/slip`);
    assert.equal(otherSlip.status, 403);

    // Employee can view own published payroll & salary structure
    const myRes = await empAgent.get('/api/payroll/my');
    assert.equal(myRes.status, 200);
    assert.equal(myRes.body.data.salaryStructure.basic, 90000);
    assert.equal(myRes.body.data.items.length, 2); // Nov PAID + Dec PROCESSED
  });

  it('5. Generates valid binary PDF salary slip for authorized employee', async () => {
    const priyaNov = await Payroll.findOne({
      employeeId: seeded.employees.engEmp._id,
      month: 11,
      year: 2026,
    });

    const pdfRes = await empAgent
      .get(`/api/payroll/${priyaNov._id.toString()}/slip`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });

    assert.equal(pdfRes.status, 200);
    assert.match(pdfRes.headers['content-type'], /application\/pdf/);
    assert.match(pdfRes.headers['content-disposition'], /Payslip-EMP-0007-2026-11\.pdf/);
    assert.ok(Buffer.isBuffer(pdfRes.body));
    assert.equal(pdfRes.body.subarray(0, 5).toString('utf8'), '%PDF-');
    assert.ok(pdfRes.body.length > 1000);
  });
});

