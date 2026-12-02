import Application from '../models/Application.js';
import InterviewRound from '../models/InterviewRound.js';
import Reminder from '../models/Reminder.js';
import { CLOSED_STATUSES, RESPONDED_STATUSES, STAGE_KEYS } from '../constants.js';
import { DAY_MS } from '../utils/validate.js';

// GET /api/dashboard
// Every number is calculated by MongoDB from the signed-in user's own documents.
export async function getDashboard(req, res) {
  const owner = req.user._id;
  const now = new Date();
  const soon = new Date(now.getTime() + 14 * DAY_MS);
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1)); // 6 months incl. this one

  const [statusRows, monthRows, followUps, interviews, reminders] = await Promise.all([
    // 1) how many applications in each status
    Application.aggregate([{ $match: { owner } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    // 2) applications per month (by applied date)
    Application.aggregate([
      { $match: { owner, appliedAt: { $gte: monthStart } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$appliedAt' } }, count: { $sum: 1 } } },
    ]),
    // 3) follow-ups due within 14 days (overdue ones included)
    Application.find({
      owner, archived: false, status: { $nin: CLOSED_STATUSES }, nextFollowUpAt: { $ne: null, $lte: soon },
    }).sort({ nextFollowUpAt: 1 }).limit(10).select('company role status nextFollowUpAt').lean(),
    // 4) upcoming interview rounds
    InterviewRound.find({ owner, scheduledAt: { $gte: now }, outcome: 'pending' })
      .sort({ scheduledAt: 1 }).limit(5).populate({ path: 'application', select: 'company role' }).lean(),
    // 5) open reminders due within 14 days
    Reminder.find({ owner, done: false, dueAt: { $lte: soon } })
      .sort({ dueAt: 1 }).limit(10).populate({ path: 'application', select: 'company role' }).lean(),
  ]);

  const byStatus = Object.fromEntries(STAGE_KEYS.map((k) => [k, 0]));
  statusRows.forEach((row) => { byStatus[row._id] = row.count; });
  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);
  const applied = total - byStatus.saved; // "Saved" jobs have not been sent yet
  const responded = RESPONDED_STATUSES.reduce((sum, k) => sum + byStatus[k], 0);

  // Build the last 6 months in order, filling months without data with 0.
  const monthCounts = Object.fromEntries(monthRows.map((r) => [r._id, r.count]));
  const byMonth = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + i, 1));
    const key = d.toISOString().slice(0, 7);
    byMonth.push({ month: key, count: monthCounts[key] || 0 });
  }

  res.json({
    totals: {
      total,
      applied,
      interviewing: byStatus.interview,
      offers: byStatus.offer,
      responded,
      responseRate: applied ? Math.round((responded / applied) * 1000) / 10 : 0, // percent, 1 decimal
    },
    byStatus,
    byMonth,
    upcomingFollowUps: followUps,
    upcomingInterviews: interviews,
    upcomingReminders: reminders,
  });
}
