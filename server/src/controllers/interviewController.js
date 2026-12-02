import Application from '../models/Application.js';
import InterviewRound from '../models/InterviewRound.js';
import { ApiError } from '../middleware/errorHandler.js';
import { findOwned } from '../utils/findOwned.js';
import { asText, paginationMeta, parseInterviewInput, parsePagination } from '../utils/validate.js';

// POST /api/applications/:id/interviews
export async function createInterview(req, res) {
  const app = await findOwned(Application, req.params.id, req.user._id, 'Application');
  const { data, errors } = parseInterviewInput(req.body);
  if (Object.keys(errors).length) throw new ApiError(400, 'Validation failed', errors);
  const interview = await InterviewRound.create({ ...data, owner: req.user._id, application: app._id });
  res.status(201).json({ interview });
}

// GET /api/interviews?when=upcoming|past|all&page=&limit=
export async function listInterviews(req, res) {
  const when = asText(req.query.when) || 'upcoming';
  if (!['upcoming', 'past', 'all'].includes(when)) throw new ApiError(400, 'when must be upcoming, past or all');
  const { page, limit, skip } = parsePagination(req.query);

  const filter = { owner: req.user._id };
  if (when === 'upcoming') filter.scheduledAt = { $gte: new Date() };
  if (when === 'past') filter.scheduledAt = { $lt: new Date() };
  const sort = when === 'past' ? { scheduledAt: -1 } : { scheduledAt: 1 };

  const [data, total] = await Promise.all([
    InterviewRound.find(filter).sort(sort).skip(skip).limit(limit)
      .populate({ path: 'application', select: 'company role status' }).lean(),
    InterviewRound.countDocuments(filter),
  ]);
  res.json({ data, pagination: paginationMeta(page, limit, total) });
}

// PATCH /api/interviews/:id
export async function updateInterview(req, res) {
  const interview = await findOwned(InterviewRound, req.params.id, req.user._id, 'Interview round');
  const { data, errors } = parseInterviewInput(req.body, { partial: true });
  if (Object.keys(errors).length) throw new ApiError(400, 'Validation failed', errors);
  Object.assign(interview, data);
  await interview.save();
  res.json({ interview });
}

// DELETE /api/interviews/:id
export async function deleteInterview(req, res) {
  const interview = await findOwned(InterviewRound, req.params.id, req.user._id, 'Interview round');
  await interview.deleteOne();
  res.json({ message: 'Interview round deleted' });
}
