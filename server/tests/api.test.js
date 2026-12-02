// Backend tests: Node's built-in test runner + Supertest.
// They need a running MongoDB. They use a SEPARATE database (name must contain "test").
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';

// 1) Configure the environment BEFORE importing the app (config is read at import time).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-test-secret-123456';
process.env.MONGODB_URI = process.env.MONGODB_URI_TEST || 'mongodb://127.0.0.1:27017/applytrack_test';
if (!/test/i.test(new URL(process.env.MONGODB_URI).pathname)) {
  throw new Error('Refusing to run: the test database name must contain "test" because tests delete all data.');
}

const { default: request } = await import('supertest');
const { default: mongoose } = await import('mongoose');
const { default: app } = await import('../src/app.js');
const { connectDB } = await import('../src/config/db.js');
const { default: User } = await import('../src/models/User.js');
const { default: Application } = await import('../src/models/Application.js');
const { default: InterviewRound } = await import('../src/models/InterviewRound.js');
const { default: Reminder } = await import('../src/models/Reminder.js');

const models = [User, Application, InterviewRound, Reminder];
const password = 'Passw0rdTest';
const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

// Registers a user and returns a Supertest "agent" that keeps the auth cookie.
async function signUp(name, email) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send({ name, email, password });
  assert.equal(res.status, 201);
  return agent;
}

before(async () => {
  await connectDB(process.env.MONGODB_URI);
  await Promise.all(models.map((m) => m.init())); // build indexes (needed for the unique tests)
  await Promise.all(models.map((m) => m.deleteMany({})));
});

after(async () => {
  await Promise.all(models.map((m) => m.deleteMany({})));
  await mongoose.disconnect();
});

describe('basics', () => {
  it('health check works', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
  });

  it('returns JSON 404 for unknown routes', async () => {
    const res = await request(app).get('/api/nope');
    assert.equal(res.status, 404);
    assert.ok(res.body.message);
  });
});

describe('authentication', () => {
  it('rejects invalid registration data', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'A', email: 'bad', password: 'short' });
    assert.equal(res.status, 400);
    assert.ok(res.body.errors.email && res.body.errors.password && res.body.errors.name);
  });

  it('registers, sets an HttpOnly cookie, hides the password and ignores a requested role', async () => {
    const res = await request(app).post('/api/auth/register')
      .send({ name: 'Rita Test', email: 'Rita@Example.com', password, role: 'admin' });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.email, 'rita@example.com');
    assert.equal(res.body.user.role, 'user');
    assert.equal(res.body.user.password, undefined);
    assert.match(res.headers['set-cookie'][0], /token=.*HttpOnly/i);
    const stored = await User.findOne({ email: 'rita@example.com' }).select('+password');
    assert.notEqual(stored.password, password); // stored as a bcrypt hash
  });

  it('rejects a duplicate email with 409', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'Rita Two', email: 'rita@example.com', password });
    assert.equal(res.status, 409);
  });

  it('logs in, reads /me and logs out', async () => {
    const agent = request.agent(app);
    const bad = await agent.post('/api/auth/login').send({ email: 'rita@example.com', password: 'WrongPass1' });
    assert.equal(bad.status, 401);
    assert.equal((await agent.get('/api/auth/me')).status, 401);

    const ok = await agent.post('/api/auth/login').send({ email: 'rita@example.com', password });
    assert.equal(ok.status, 200);
    assert.equal((await agent.get('/api/auth/me')).body.user.name, 'Rita Test');

    await agent.post('/api/auth/logout');
    assert.equal((await agent.get('/api/auth/me')).status, 401);
  });

  it('blocks protected routes without a cookie', async () => {
    assert.equal((await request(app).get('/api/applications')).status, 401);
    assert.equal((await request(app).get('/api/dashboard')).status, 401);
  });
});

describe('applications: the full user journey', () => {
  it('add -> move Applied > Interview > Offer -> interview round -> dashboard updates', async () => {
    const agent = await signUp('Journey User', 'journey@example.com');

    const created = await agent.post('/api/applications').send({
      company: 'Acme Cloud', role: 'Full-Stack Engineer', jobUrl: 'https://jobs.example.com/1',
      location: 'Remote', workMode: 'remote', salaryMin: 1000000, salaryMax: 1500000,
      appliedAt: day(-10), nextFollowUpAt: day(2), status: 'applied',
    });
    assert.equal(created.status, 201);
    const id = created.body.application._id;

    for (const status of ['interview', 'offer']) {
      const res = await agent.patch(`/api/applications/${id}/status`).send({ status });
      assert.equal(res.status, 200);
      assert.equal(res.body.application.status, status);
    }
    // persisted in MongoDB
    assert.equal((await agent.get(`/api/applications/${id}`)).body.application.status, 'offer');

    const round = await agent.post(`/api/applications/${id}/interviews`).send({
      scheduledAt: new Date(Date.now() + 3 * 86400000).toISOString(), type: 'technical', interviewer: 'Sam', prepNotes: 'Revise hooks',
    });
    assert.equal(round.status, 201);

    const dash = (await agent.get('/api/dashboard')).body;
    assert.equal(dash.totals.total, 1);
    assert.equal(dash.byStatus.offer, 1);
    assert.equal(dash.totals.offers, 1);
    assert.equal(dash.totals.responseRate, 100);
    assert.equal(dash.upcomingInterviews.length, 1);
    assert.equal(dash.upcomingFollowUps.length, 1);
    assert.equal(dash.byMonth.length, 6);
  });

  it('validates input (missing fields, bad status, bad dates, bad URL, salary range)', async () => {
    const agent = await signUp('Validation User', 'validation@example.com');
    const res = await agent.post('/api/applications').send({ company: '', role: 'Dev', jobUrl: 'ftp://x', status: 'nonsense', salaryMin: 9, salaryMax: 1 });
    assert.equal(res.status, 400);
    assert.ok(res.body.errors.company && res.body.errors.jobUrl && res.body.errors.status && res.body.errors.salaryMax);

    const badDates = await agent.post('/api/applications').send({ company: 'X', role: 'Y', appliedAt: day(-1), nextFollowUpAt: day(-5) });
    assert.equal(badDates.status, 400);
    assert.ok(badDates.body.errors.nextFollowUpAt);

    const notADate = await agent.post('/api/applications').send({ company: 'X', role: 'Y', appliedAt: 'not-a-date' });
    assert.equal(notADate.status, 400);

    const badId = await agent.get('/api/applications/not-an-id');
    assert.equal(badId.status, 404);
  });

  it('rejects a duplicate job URL for the same user with 409', async () => {
    const agent = await signUp('Dup User', 'dup@example.com');
    const body = { company: 'Dup Co', role: 'Dev', jobUrl: 'https://jobs.example.com/dup' };
    assert.equal((await agent.post('/api/applications').send(body)).status, 201);
    assert.equal((await agent.post('/api/applications').send(body)).status, 409);
  });

  it('paginates and filters the list, and supports archive + delete', async () => {
    const agent = await signUp('List User', 'list@example.com');
    for (const [company, status] of [['Alpha', 'applied'], ['Beta', 'interview'], ['Gamma', 'applied']]) {
      await agent.post('/api/applications').send({ company, role: 'Dev', status, location: 'Pune', workMode: 'hybrid' });
    }
    const page1 = (await agent.get('/api/applications?limit=2&page=1')).body;
    assert.equal(page1.data.length, 2);
    assert.equal(page1.pagination.total, 3);
    assert.equal(page1.pagination.totalPages, 2);

    assert.equal((await agent.get('/api/applications?status=interview')).body.data.length, 1);
    assert.equal((await agent.get('/api/applications?company=alp')).body.data[0].company, 'Alpha');
    assert.equal((await agent.get('/api/applications?workMode=remote')).body.data.length, 0);
    assert.equal((await agent.get('/api/applications?status=bogus')).status, 400);
    assert.equal((await agent.get(`/api/applications?from=${day(1)}&to=${day(-1)}`)).status, 400);

    const id = page1.data[0]._id;
    await agent.patch(`/api/applications/${id}/archive`).send({ archived: true });
    assert.equal((await agent.get('/api/applications')).body.pagination.total, 2); // archived hidden by default
    assert.equal((await agent.get('/api/applications?archived=true')).body.pagination.total, 1);

    assert.equal((await agent.delete(`/api/applications/${id}`)).status, 200);
    assert.equal((await agent.get(`/api/applications/${id}`)).status, 404);
  });

  it('tracks reminders and interview outcomes', async () => {
    const agent = await signUp('Reminder User', 'reminder@example.com');
    const id = (await agent.post('/api/applications').send({ company: 'Rem Co', role: 'Dev' })).body.application._id;
    const reminder = (await agent.post(`/api/applications/${id}/reminders`).send({ title: 'Email recruiter', dueAt: day(1) })).body.reminder;
    assert.equal((await agent.patch(`/api/reminders/${reminder._id}`).send({ done: true })).body.reminder.done, true);
    assert.equal((await agent.post(`/api/applications/${id}/reminders`).send({ title: '', dueAt: 'x' })).status, 400);

    const round = (await agent.post(`/api/applications/${id}/interviews`).send({ scheduledAt: new Date().toISOString(), type: 'hr' })).body.interview;
    assert.equal((await agent.patch(`/api/interviews/${round._id}`).send({ outcome: 'passed' })).body.interview.outcome, 'passed');
    assert.equal((await agent.patch(`/api/interviews/${round._id}`).send({ outcome: 'maybe' })).status, 400);
  });
});

describe('CSV export', () => {
  it('escapes dangerous cells and only exports the signed-in user\'s rows', async () => {
    const a = await signUp('Export A', 'export-a@example.com');
    const b = await signUp('Export B', 'export-b@example.com');
    await a.post('/api/applications').send({ company: '=HYPERLINK("http://evil.test")', role: 'Dev, "Senior"', notes: 'line1\nline2' });
    await b.post('/api/applications').send({ company: 'SecretCompanyOfB', role: 'Dev' });

    const res = await a.get('/api/applications/export.csv');
    assert.equal(res.status, 200);
    assert.match(res.headers['content-type'], /text\/csv/);
    assert.match(res.headers['content-disposition'], /attachment/);
    assert.ok(res.text.includes(`"'=HYPERLINK(""http://evil.test"")"`), 'formula is neutralised and quotes are doubled');
    assert.ok(res.text.includes('"Dev, ""Senior"""'), 'commas and quotes are escaped');
    assert.ok(!res.text.includes('SecretCompanyOfB'), 'other users data must not leak');
    assert.equal((await request(app).get('/api/applications/export.csv')).status, 401);
  });
});

describe('data isolation between users', () => {
  it('a second user cannot read, change, delete or see the first user\'s data', async () => {
    const owner = await signUp('Owner', 'owner@example.com');
    const intruder = await signUp('Intruder', 'intruder@example.com');

    const id = (await owner.post('/api/applications').send({ company: 'Private Co', role: 'Dev' })).body.application._id;
    const interviewId = (await owner.post(`/api/applications/${id}/interviews`).send({ scheduledAt: new Date().toISOString() })).body.interview._id;
    const reminderId = (await owner.post(`/api/applications/${id}/reminders`).send({ title: 'Secret', dueAt: day(1) })).body.reminder._id;

    assert.equal((await intruder.get(`/api/applications/${id}`)).status, 404);
    assert.equal((await intruder.patch(`/api/applications/${id}`).send({ role: 'Hacked' })).status, 404);
    assert.equal((await intruder.patch(`/api/applications/${id}/status`).send({ status: 'offer' })).status, 404);
    assert.equal((await intruder.patch(`/api/applications/${id}/archive`).send({ archived: true })).status, 404);
    assert.equal((await intruder.delete(`/api/applications/${id}`)).status, 404);
    assert.equal((await intruder.post(`/api/applications/${id}/interviews`).send({ scheduledAt: new Date().toISOString() })).status, 404);
    assert.equal((await intruder.patch(`/api/interviews/${interviewId}`).send({ outcome: 'failed' })).status, 404);
    assert.equal((await intruder.delete(`/api/interviews/${interviewId}`)).status, 404);
    assert.equal((await intruder.patch(`/api/reminders/${reminderId}`).send({ done: true })).status, 404);
    assert.equal((await intruder.delete(`/api/reminders/${reminderId}`)).status, 404);

    assert.equal((await intruder.get('/api/applications')).body.pagination.total, 0);
    assert.equal((await intruder.get('/api/interviews?when=all')).body.pagination.total, 0);
    assert.equal((await intruder.get('/api/reminders')).body.pagination.total, 0);
    assert.equal((await intruder.get('/api/dashboard')).body.totals.total, 0);

    // The owner's record is untouched.
    const still = (await owner.get(`/api/applications/${id}`)).body.application;
    assert.equal(still.role, 'Dev');
    assert.equal(still.status, 'applied');
  });
});

describe('role-based authorization', () => {
  it('only admins can open /api/admin/overview', async () => {
    const user = await signUp('Normal User', 'normal@example.com');
    assert.equal((await user.get('/api/admin/overview')).status, 403);
    assert.equal((await request(app).get('/api/admin/overview')).status, 401);

    await User.create({ name: 'Admin Test', email: 'admin-test@example.com', password, role: 'admin' });
    const admin = request.agent(app);
    await admin.post('/api/auth/login').send({ email: 'admin-test@example.com', password });
    const res = await admin.get('/api/admin/overview');
    assert.equal(res.status, 200);
    assert.ok(res.body.totals.users >= 2);
  });
});

describe('pipeline settings', () => {
  it('lets a user rename and reorder stages, and rejects invalid lists', async () => {
    const agent = await signUp('Stage User', 'stage@example.com');
    const stages = (await agent.get('/api/auth/me')).body.user.stages;
    const renamed = [...stages].reverse().map((s) => (s.key === 'assessment' ? { ...s, label: 'Online Test' } : s));
    const ok = await agent.put('/api/auth/stages').send({ stages: renamed });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.user.stages[0].key, 'withdrawn');
    assert.equal((await agent.put('/api/auth/stages').send({ stages: stages.slice(1) })).status, 400);
  });
});
