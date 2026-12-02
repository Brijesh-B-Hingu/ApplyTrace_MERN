import Application from '../models/Application.js';
import InterviewRound from '../models/InterviewRound.js';
import Reminder from '../models/Reminder.js';
import { ApiError } from '../middleware/errorHandler.js';
import { findOwned } from '../utils/findOwned.js';
import { csvRow } from '../utils/csv.js';
import {
  DAY_MS, asText, checkApplicationCrossFields, escapeRegex, paginationMeta,
  parseApplicationInput, parseDate, parsePagination, todayUtc,
} from '../utils/validate.js';
import { STAGE_KEYS, WORK_MODES } from '../constants.js';

// Builds the MongoDB filter from ?status=&company=&location=&workMode=&from=&to=&archived=
// The owner is ALWAYS part of the filter, so one user can never see another user's data.
function buildFilter(req) {
  const q = req.query;
  const filter = { owner: req.user._id };
  const errors = {};

  const status = asText(q.status);
  if (status) {
    const list = status.split(',').map((s) => s.trim());
    if (list.some((s) => !STAGE_KEYS.includes(s))) errors.status = 'Unknown status';
    else filter.status = { $in: list };
  }
  const company = asText(q.company).slice(0, 100);
  if (company) filter.company = { $regex: escapeRegex(company), $options: 'i' };
  const location = asText(q.location).slice(0, 100);
  if (location) filter.location = { $regex: escapeRegex(location), $options: 'i' };

  const workMode = asText(q.workMode);
  if (workMode) {
    if (!WORK_MODES.includes(workMode)) errors.workMode = 'Unknown work mode';
    else filter.workMode = workMode;
  }

  // archived=false (default) | true | all
  const archived = asText(q.archived);
  if (archived === 'true') filter.archived = true;
  else if (archived !== 'all') filter.archived = false;

  const from = asText(q.from) ? parseDate(asText(q.from)) : null;
  const to = asText(q.to) ? parseDate(asText(q.to)) : null;
  if (asText(q.from) && !from) errors.from = 'Invalid "from" date';
  if (asText(q.to) && !to) errors.to = 'Invalid "to" date';
  if (from && to && from > to) errors.to = '"To" date must not be before "from" date';
  if (from || to) {
    filter.appliedAt = {};
    if (from) filter.appliedAt.$gte = from;
    if (to) filter.appliedAt.$lte = new Date(to.getTime() + DAY_MS - 1); // include the whole "to" day
  }
  if (Object.keys(errors).length) throw new ApiError(400, 'Invalid filters', errors);
  return filter;
}

const SORTS = {
  '-updatedAt': { updatedAt: -1 },
  '-appliedAt': { appliedAt: -1 },
  appliedAt: { appliedAt: 1 },
  company: { company: 1 },
  nextFollowUpAt: { nextFollowUpAt: 1 },
};

// Moves an application to a new status and records it in the history.
function setStatus(app, status) {
  if (app.status === status && app.statusHistory.length) return;
  app.status = status;
  app.statusHistory.push({ status });
  if (status !== 'saved' && !app.appliedAt) app.appliedAt = todayUtc(); // applying "today" by default
}

// GET /api/applications
export async function listApplications(req, res) {
  const filter = buildFilter(req);
  const { page, limit, skip } = parsePagination(req.query);
  const sort = { ...(SORTS[asText(req.query.sort)] || SORTS['-updatedAt']), _id: -1 };

  const [data, total] = await Promise.all([
    Application.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Application.countDocuments(filter),
  ]);
  res.json({ data, pagination: paginationMeta(page, limit, total) });
}

// GET /api/applications/export.csv  (only the signed-in user's rows, same filters as the list)
export async function exportCsv(req, res) {
  const filter = buildFilter(req);
  const rows = await Application.find(filter).sort({ appliedAt: -1, _id: -1 }).limit(10000).lean();
  const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

  const lines = [
    csvRow(['Company', 'Role', 'Status', 'Work mode', 'Location', 'Salary min', 'Salary max', 'Currency', 'Source',
      'Job URL', 'Applied date', 'Next follow-up', 'Archived', 'Contact name', 'Contact email', 'Notes']),
    ...rows.map((a) => csvRow([a.company, a.role, a.status, a.workMode, a.location, a.salaryMin, a.salaryMax,
      a.salaryCurrency, a.source, a.jobUrl, day(a.appliedAt), day(a.nextFollowUpAt), a.archived ? 'yes' : 'no',
      a.contactName, a.contactEmail, a.notes])),
  ];
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="applytrack-export-${day(new Date())}.csv"`);
  res.send(`\uFEFF${lines.join('\r\n')}\r\n`); // BOM so Excel reads UTF-8 correctly
}

// POST /api/applications
export async function createApplication(req, res) {
  const { data, errors } = parseApplicationInput(req.body);
  const status = data.status || 'applied';
  const appliedAt = data.appliedAt === undefined ? (status === 'saved' ? null : todayUtc()) : data.appliedAt;
  checkApplicationCrossFields({ ...data, appliedAt }, errors);
  if (Object.keys(errors).length) throw new ApiError(400, 'Validation failed', errors);

  const app = await Application.create({
    ...data, status, appliedAt, owner: req.user._id, statusHistory: [{ status }],
  });
  res.status(201).json({ application: app });
}

// GET /api/applications/:id  (with its interview rounds and reminders)
export async function getApplication(req, res) {
  const app = await findOwned(Application, req.params.id, req.user._id, 'Application');
  const [interviews, reminders] = await Promise.all([
    InterviewRound.find({ application: app._id, owner: req.user._id }).sort({ scheduledAt: 1 }).lean(),
    Reminder.find({ application: app._id, owner: req.user._id }).sort({ dueAt: 1 }).lean(),
  ]);
  res.json({ application: app, interviews, reminders });
}

// PATCH /api/applications/:id
export async function updateApplication(req, res) {
  const app = await findOwned(Application, req.params.id, req.user._id, 'Application');
  const { data, errors } = parseApplicationInput(req.body, { partial: true });

  const pick = (key) => (data[key] !== undefined ? data[key] : app[key]);
  checkApplicationCrossFields(
    { appliedAt: pick('appliedAt'), nextFollowUpAt: pick('nextFollowUpAt'), salaryMin: pick('salaryMin'), salaryMax: pick('salaryMax') },
    errors
  );
  if (Object.keys(errors).length) throw new ApiError(400, 'Validation failed', errors);

  const { status, ...rest } = data;
  Object.assign(app, rest);
  if (status) setStatus(app, status);
  await app.save();
  res.json({ application: app });
}

// PATCH /api/applications/:id/status   (used by the Kanban board and the status dropdown)
export async function updateStatus(req, res) {
  const status = asText(req.body.status);
  if (!STAGE_KEYS.includes(status)) throw new ApiError(400, 'Validation failed', { status: 'Unknown status' });
  const app = await findOwned(Application, req.params.id, req.user._id, 'Application');
  setStatus(app, status);
  await app.save();
  res.json({ application: app });
}

// PATCH /api/applications/:id/archive   body: { archived: true|false }
export async function archiveApplication(req, res) {
  if (typeof req.body.archived !== 'boolean') throw new ApiError(400, 'Validation failed', { archived: 'Must be true or false' });
  const app = await findOwned(Application, req.params.id, req.user._id, 'Application');
  app.archived = req.body.archived;
  await app.save();
  res.json({ application: app });
}

// DELETE /api/applications/:id  (also removes its interview rounds and reminders)
export async function deleteApplication(req, res) {
  const app = await findOwned(Application, req.params.id, req.user._id, 'Application');
  await Promise.all([
    InterviewRound.deleteMany({ application: app._id, owner: req.user._id }),
    Reminder.deleteMany({ application: app._id, owner: req.user._id }),
    app.deleteOne(),
  ]);
  res.json({ message: 'Application deleted' });
}
