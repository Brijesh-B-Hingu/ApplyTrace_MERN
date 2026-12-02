// Seeds a DEMO admin account and sample data:   npm run seed
// Refuses to run in production. Safe to run many times (it resets only the demo user's data).
import mongoose from 'mongoose';
import { config } from './config/env.js';
import { connectDB } from './config/db.js';
import User from './models/User.js';
import Application from './models/Application.js';
import InterviewRound from './models/InterviewRound.js';
import Reminder from './models/Reminder.js';

if (config.isProd) {
  console.error('Refusing to seed demo data because NODE_ENV=production.');
  process.exit(1);
}

const DEMO_EMAIL = 'demo@applytrack.dev';
const DEMO_PASSWORD = 'Demo@12345';

const DAY = 24 * 60 * 60 * 1000;
const dayOffset = (n) => { // UTC midnight, n days from today (negative = past)
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) + n * DAY);
};
const at = (n, hour) => new Date(dayOffset(n).getTime() + hour * 60 * 60 * 1000);

// [company, role, location, workMode, status, appliedDaysAgo, followUpInDays, source, salaryMin, salaryMax]
const rows = [
  ['Northwind Labs', 'Frontend Developer', 'Bengaluru, IN', 'hybrid', 'interview', -12, 2, 'LinkedIn', 900000, 1400000],
  ['Acme Cloud', 'Junior Full-Stack Engineer', 'Remote', 'remote', 'offer', -35, 3, 'Referral', 1200000, 1600000],
  ['Globex Systems', 'React Developer', 'Pune, IN', 'onsite', 'applied', -4, 5, 'Company website', 700000, 1000000],
  ['Initech Software', 'Node.js Developer', 'Hyderabad, IN', 'hybrid', 'assessment', -9, 1, 'Naukri', 800000, 1200000],
  ['Umbrella Analytics', 'MERN Stack Intern', 'Remote', 'remote', 'rejected', -50, null, 'Internshala', 300000, 480000],
  ['Stark Digital', 'Software Engineer I', 'Mumbai, IN', 'onsite', 'applied', -2, -1, 'LinkedIn', 1000000, 1500000],
  ['Wayne Retail Tech', 'Web Developer', 'Ahmedabad, IN', 'onsite', 'saved', null, null, 'Job board', 600000, 900000],
  ['Hooli Apps', 'Frontend Engineer', 'Remote', 'remote', 'applied', -21, 4, 'AngelList', 1100000, 1700000],
  ['Pied Piper Data', 'Backend Developer', 'Chennai, IN', 'hybrid', 'interview', -18, 6, 'Referral', 950000, 1350000],
  ['Soylent Foods Tech', 'Full-Stack Developer', 'Surat, IN', 'onsite', 'withdrawn', -40, null, 'Walk-in', 500000, 800000],
  ['Cyberdyne Robotics', 'UI Engineer', 'Bengaluru, IN', 'hybrid', 'rejected', -65, null, 'LinkedIn', 1000000, 1500000],
  ['Tyrell Solutions', 'JavaScript Developer', 'Remote', 'remote', 'applied', -75, null, 'Company website', 800000, 1100000],
  ['Wonka Interactive', 'React Native Developer', 'Delhi, IN', 'hybrid', 'saved', null, null, 'Twitter', 900000, 1300000],
  ['Vandelay Industries', 'API Developer', 'Remote', 'remote', 'assessment', -6, 2, 'Recruiter email', 1000000, 1400000],
];

async function run() {
  await connectDB(config.mongoUri);
  await Promise.all([User.init(), Application.init()]); // make sure indexes exist

  let user = await User.findOne({ email: DEMO_EMAIL });
  if (user) {
    await Promise.all([
      Application.deleteMany({ owner: user._id }),
      InterviewRound.deleteMany({ owner: user._id }),
      Reminder.deleteMany({ owner: user._id }),
    ]);
  } else {
    user = await User.create({ name: 'Demo Admin', email: DEMO_EMAIL, password: DEMO_PASSWORD, role: 'admin' });
  }

  const apps = await Application.insertMany(rows.map(([company, role, location, workMode, status, applied, followUp, source, salaryMin, salaryMax], i) => ({
    owner: user._id, company, role, location, workMode, status, source, salaryMin, salaryMax, salaryCurrency: 'INR',
    jobUrl: `https://jobs.example.com/demo/${i + 1}`,
    appliedAt: applied === null ? null : dayOffset(applied),
    nextFollowUpAt: followUp === null ? null : dayOffset(followUp),
    notes: 'DEMO DATA - safe to delete.',
    isDemo: true,
    statusHistory: [{ status: 'saved', changedAt: dayOffset((applied ?? -1) - 1) }, { status, changedAt: dayOffset(applied ?? -1) }],
  })));
  const byName = Object.fromEntries(apps.map((a) => [a.company, a]));

  const round = (company, scheduledAt, type, interviewer, prepNotes, outcome = 'pending') => ({
    owner: user._id, application: byName[company]._id, scheduledAt, type, interviewer, prepNotes, outcome,
  });
  await InterviewRound.insertMany([
    round('Northwind Labs', at(-7, 10), 'phone', 'Priya (Recruiter)', 'Talk about projects and notice period.', 'passed'),
    round('Northwind Labs', at(3, 15), 'technical', 'Rahul (Senior Engineer)', 'Revise React hooks, closures, REST design.'),
    round('Acme Cloud', at(-20, 11), 'technical', 'Sam Lee', 'Live coding: arrays and async JS.', 'passed'),
    round('Acme Cloud', at(-10, 16), 'hr', 'Dana (HR)', 'Salary expectations and relocation.', 'passed'),
    round('Pied Piper Data', at(5, 11), 'technical', 'Richard H.', 'MongoDB indexing and aggregation questions.'),
    round('Pied Piper Data', at(12, 14), 'onsite', 'Panel', 'System design basics; bring laptop.'),
    round('Initech Software', at(-3, 9), 'assessment', 'Online platform', 'Timed coding test, 90 minutes.', 'passed'),
  ]);

  await Reminder.insertMany([
    { owner: user._id, application: byName['Acme Cloud']._id, title: 'Reply to the offer email', dueAt: dayOffset(2) },
    { owner: user._id, application: byName['Globex Systems']._id, title: 'Send a follow-up to the recruiter', dueAt: dayOffset(4) },
    { owner: user._id, application: byName['Stark Digital']._id, title: 'Check application status on the portal', dueAt: dayOffset(-1) },
  ]);

  console.log(`Seeded ${apps.length} demo applications for ${DEMO_EMAIL} (password: ${DEMO_PASSWORD}) - DEVELOPMENT ONLY.`);
}

try {
  await run();
} catch (err) {
  console.error('Seeding failed:', err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
