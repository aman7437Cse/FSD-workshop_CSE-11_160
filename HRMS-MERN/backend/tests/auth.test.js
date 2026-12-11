import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { Leave } from '../src/models/Leave.js';
import { seedInitialData } from '../src/seeds/seedData.js';

let seeded;

async function loginAgent(email, password = 'Password@123') {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email, password });
  return { agent, res };
}

describe('Phase 2 — Authentication & Role-Based Authorization', () => {
  before(async () => {
    await connectDatabase();
    seeded = await seedInitialData();
  });

  after(async () => {
    await disconnectDatabase();
  });

  it('1. Valid login succeeds, sets HttpOnly cookie, and hides passwordHash', async () => {
    const { agent, res } = await loginAgent('aarav.sharma@peoplecore.io');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.role, 'ADMIN');
    assert.equal(res.body.data.user.passwordHash, undefined);

    const setCookie = res.headers['set-cookie']?.join(';') || '';
    assert.match(setCookie, /hrms_token=/);
    assert.match(setCookie, /HttpOnly/i);

    const meRes = await agent.get('/api/auth/me');
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.user.email, 'aarav.sharma@peoplecore.io');
    assert.equal(meRes.body.data.employee.employeeCode, 'EMP-0001');
  });

  it('2. Invalid password returns 401 Unauthorized', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'aarav.sharma@peoplecore.io', password: 'WrongPassword!' });

    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
  });

  it('3. Invalid / non-existent email returns 422 or 401', async () => {
    const malformed = await request(app)
      .post('/api/auth/login')
      .send({ email: 'not-an-email', password: 'Password@123' });
    assert.equal(malformed.status, 422);

    const unknown = await request(app)
      .post('/api/auth/login')
      .send({ email: 'unknown@peoplecore.io', password: 'Password@123' });
    assert.equal(unknown.status, 401);
  });

  it('4. Unauthenticated API requests are rejected with 401', async () => {
    const meRes = await request(app).get('/api/auth/me');
    assert.equal(meRes.status, 401);

    const empRes = await request(app).get('/api/employees');
    assert.equal(empRes.status, 401);

    const regRes = await request(app).post('/api/auth/register').send({
      email: 'hacker@peoplecore.io',
      password: 'Password@123',
      firstName: 'Test',
      lastName: 'User',
      role: 'ADMIN',
    });
    assert.equal(regRes.status, 401);
  });

  it('5. Expired JWT is rejected with 401 TOKEN_EXPIRED', async () => {
    const expiredToken = jwt.sign(
      { sub: seeded.users.adminUser._id.toString(), role: 'ADMIN' },
      env.JWT_SECRET,
      { expiresIn: -10 }
    );

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);

    assert.equal(res.status, 401);
    assert.equal(res.body.code, 'TOKEN_EXPIRED');
  });

  it('6. Admin can register new user, and duplicate registration returns 409', async () => {
    const { agent } = await loginAgent('aarav.sharma@peoplecore.io');

    const createRes = await agent.post('/api/auth/register').send({
      email: 'new.hire@peoplecore.io',
      password: 'Password@123',
      role: 'EMPLOYEE',
      firstName: 'Riya',
      lastName: 'Sen',
      designation: 'Product Analyst',
    });

    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.data.user.email, 'new.hire@peoplecore.io');
    assert.equal(createRes.body.data.user.passwordHash, undefined);

    const dupRes = await agent.post('/api/auth/register').send({
      email: 'new.hire@peoplecore.io',
      password: 'Password@123',
      role: 'EMPLOYEE',
      firstName: 'Riya',
      lastName: 'Sen',
    });
    assert.equal(dupRes.status, 409);
  });

  it('7. Employee attempting Admin endpoints or another employee record gets 403', async () => {
    const { agent } = await loginAgent('priya.nair@peoplecore.io');

    const regRes = await agent.post('/api/auth/register').send({
      email: 'unauth.create@peoplecore.io',
      password: 'Password@123',
      role: 'EMPLOYEE',
      firstName: 'Bad',
      lastName: 'Actor',
    });
    assert.equal(regRes.status, 403);

    const adminOverview = await agent.get('/api/employees/admin-overview');
    assert.equal(adminOverview.status, 403);

    const allPayroll = await agent.get('/api/payroll');
    assert.equal(allPayroll.status, 403);

    const ownPayroll = await agent.get('/api/payroll/me');
    assert.equal(ownPayroll.status, 200);
    assert.equal(ownPayroll.body.data.length, 1);

    const otherEmpId = seeded.employees.salesEmp._id.toString();
    const otherProfile = await agent.get(`/api/employees/${otherEmpId}`);
    assert.equal(otherProfile.status, 403);

    const ownProfile = await agent.get(`/api/employees/${seeded.employees.engEmp._id.toString()}`);
    assert.equal(ownProfile.status, 200);
  });

  it('8. Manager can access own team only and is blocked from other teams (403)', async () => {
    const { agent } = await loginAgent('ananya.iyer@peoplecore.io');

    // Manager list returns strictly direct reports (Priya Nair)
    const teamRes = await agent.get('/api/employees');
    assert.equal(teamRes.status, 200);
    assert.equal(teamRes.body.data.length, 1);
    assert.equal(teamRes.body.data[0].employeeCode, 'EMP-0007');
    assert.equal(teamRes.body.data[0].salaryStructure, undefined);

    // Manager accessing own direct report succeeds (without salaryStructure)
    const directReportRes = await agent.get(
      `/api/employees/${seeded.employees.engEmp._id.toString()}`
    );
    assert.equal(directReportRes.status, 200);
    assert.equal(directReportRes.body.data.salaryStructure, undefined);

    // Manager accessing employee from Sales team returns 403
    const otherTeamEmpRes = await agent.get(
      `/api/employees/${seeded.employees.salesEmp._id.toString()}`
    );
    assert.equal(otherTeamEmpRes.status, 403);

    // Manager trying to review Sales employee leave returns 403
    const salesLeave = await Leave.findOne({ employeeId: seeded.employees.salesEmp._id });
    const crossReviewRes = await agent
      .patch(`/api/leaves/${salesLeave._id.toString()}/review`)
      .send({ status: 'APPROVED', reviewComment: 'Cross team test' });
    assert.equal(crossReviewRes.status, 403);

    // Manager reviewing own direct report leave succeeds
    const engLeave = await Leave.findOne({ employeeId: seeded.employees.engEmp._id });
    const ownReviewRes = await agent
      .patch(`/api/leaves/${engLeave._id.toString()}/review`)
      .send({ status: 'APPROVED', reviewComment: 'Enjoy Kerala!' });
    assert.equal(ownReviewRes.status, 200);
    assert.equal(ownReviewRes.body.data.status, 'APPROVED');
  });

  it('9. Forgot password & Reset password work end-to-end and invalidate prior sessions', async () => {
    const { agent: oldAgent } = await loginAgent('kabir.choudhary@peoplecore.io');

    const forgotRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'kabir.choudhary@peoplecore.io' });
    assert.equal(forgotRes.status, 200);
    const resetToken = forgotRes.body.data.devResetToken;
    assert.ok(resetToken);

    const resetRes = await request(app).post('/api/auth/reset-password').send({
      token: resetToken,
      newPassword: 'NewSecurePassword@2026',
    });
    assert.equal(resetRes.status, 200);

    // Old password rejected
    const oldPassLogin = await request(app).post('/api/auth/login').send({
      email: 'kabir.choudhary@peoplecore.io',
      password: 'Password@123',
    });
    assert.equal(oldPassLogin.status, 401);

    // Prior JWT invalidated by passwordChangedAt check
    const staleMe = await oldAgent.get('/api/auth/me');
    assert.equal(staleMe.status, 401);

    // New password succeeds
    const { res: newLogin } = await loginAgent(
      'kabir.choudhary@peoplecore.io',
      'NewSecurePassword@2026'
    );
    assert.equal(newLogin.status, 200);
  });

  it('10. Logout clears HttpOnly cookie and ends session', async () => {
    const { agent } = await loginAgent('aarav.sharma@peoplecore.io');
    const logoutRes = await agent.post('/api/auth/logout');
    assert.equal(logoutRes.status, 200);

    const meAfterLogout = await agent.get('/api/auth/me');
    assert.equal(meAfterLogout.status, 401);
  });
});

