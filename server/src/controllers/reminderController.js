import Application from '../models/Application.js';
import Reminder from '../models/Reminder.js';
import { ApiError } from '../middleware/errorHandler.js';
import { findOwned } from '../utils/findOwned.js';
import { asText, paginationMeta, parsePagination, parseReminderInput } from '../utils/validate.js';

// POST /api/applications/:id/reminders
export async function createReminder(req, res) {
  const app = await findOwned(Application, req.params.id, req.user._id, 'Application');
  const { data, errors } = parseReminderInput(req.body);
  if (Object.keys(errors).length) throw new ApiError(400, 'Validation failed', errors);
  const reminder = await Reminder.create({ ...data, owner: req.user._id, application: app._id });
  res.status(201).json({ reminder });
}

// GET /api/reminders?done=false&page=&limit=
export async function listReminders(req, res) {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = { owner: req.user._id };
  const done = asText(req.query.done);
  if (done === 'true' || done === 'false') filter.done = done === 'true';

  const [data, total] = await Promise.all([
    Reminder.find(filter).sort({ dueAt: 1 }).skip(skip).limit(limit)
      .populate({ path: 'application', select: 'company role' }).lean(),
    Reminder.countDocuments(filter),
  ]);
  res.json({ data, pagination: paginationMeta(page, limit, total) });
}

// PATCH /api/reminders/:id
export async function updateReminder(req, res) {
  const reminder = await findOwned(Reminder, req.params.id, req.user._id, 'Reminder');
  const { data, errors } = parseReminderInput(req.body, { partial: true });
  if (Object.keys(errors).length) throw new ApiError(400, 'Validation failed', errors);
  Object.assign(reminder, data);
  await reminder.save();
  res.json({ reminder });
}

// DELETE /api/reminders/:id
export async function deleteReminder(req, res) {
  const reminder = await findOwned(Reminder, req.params.id, req.user._id, 'Reminder');
  await reminder.deleteOne();
  res.json({ message: 'Reminder deleted' });
}
