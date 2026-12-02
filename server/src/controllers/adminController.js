import User from '../models/User.js';
import Application from '../models/Application.js';
import InterviewRound from '../models/InterviewRound.js';

// GET /api/admin/overview  (admin only)
// Admins only see totals and basic account info - never another user's applications.
export async function overview(req, res) {
  const [users, applications, interviews, recentUsers] = await Promise.all([
    User.countDocuments(),
    Application.countDocuments(),
    InterviewRound.countDocuments(),
    User.find().sort({ createdAt: -1 }).limit(8).select('name email role createdAt').lean(),
  ]);
  res.json({ totals: { users, applications, interviews }, recentUsers });
}
