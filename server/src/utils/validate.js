// Small, dependency-free validation helpers. Every helper returns clean values and
// fills an `errors` object ({ field: message }) instead of throwing, so one request
// can report ALL problems at once.
import { INTERVIEW_OUTCOMES, INTERVIEW_TYPES, STAGE_KEYS, WORK_MODES } from '../constants.js';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DAY_MS = 24 * 60 * 60 * 1000;

// Only accept real strings from query/body (blocks objects like {"$gt": ""} - NoSQL injection).
export const asText = (value) => (typeof value === 'string' ? value.trim() : '');

export const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Accepts 'YYYY-MM-DD' or a full ISO date-time. Returns a Date or null (invalid).
export function parseDate(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const date = new Date(value.trim());
  if (Number.isNaN(date.getTime())) return null;
  const year = date.getUTCFullYear();
  return year >= 2000 && year <= 2100 ? date : null;
}

export function todayUtc() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function parsePagination(query, defaultLimit = 10, maxLimit = 100) {
  const page = Math.max(1, parseInt(asText(query.page), 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(asText(query.limit), 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}

export const paginationMeta = (page, limit, total) => ({ page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) });

// Builds tiny field readers bound to one body + errors object.
function reader(body, errors, partial) {
  const present = (key) => body[key] !== undefined;

  return {
    text(data, key, label, max, required = false) {
      if (!present(key)) {
        if (required && !partial) errors[key] = `${label} is required`;
        return;
      }
      if (body[key] !== null && typeof body[key] !== 'string') return void (errors[key] = `${label} must be text`);
      const value = (body[key] || '').trim();
      if (required && !value) return void (errors[key] = `${label} is required`);
      if (value.length > max) return void (errors[key] = `${label} must be at most ${max} characters`);
      data[key] = value;
    },
    oneOf(data, key, label, allowed, required = false) {
      if (!present(key)) {
        if (required && !partial) errors[key] = `${label} is required`;
        return;
      }
      if (!allowed.includes(body[key])) return void (errors[key] = `${label} must be one of: ${allowed.join(', ')}`);
      data[key] = body[key];
    },
    date(data, key, label, required = false) {
      if (!present(key)) {
        if (required && !partial) errors[key] = `${label} is required`;
        return;
      }
      if (body[key] === null || body[key] === '') {
        if (required) errors[key] = `${label} is required`;
        else data[key] = null;
        return;
      }
      const date = parseDate(body[key]);
      if (!date) errors[key] = `${label} is not a valid date`;
      else data[key] = date;
    },
    number(data, key, label) {
      if (!present(key)) return;
      if (body[key] === null || body[key] === '') return void (data[key] = null);
      const n = typeof body[key] === 'number' || typeof body[key] === 'string' ? Number(body[key]) : NaN;
      if (!Number.isFinite(n) || n < 0 || n > 1e9) return void (errors[key] = `${label} must be a positive number`);
      data[key] = n;
    },
  };
}

// ---------- Application ----------
export function parseApplicationInput(body, { partial = false } = {}) {
  const errors = {};
  const data = {};
  const read = reader(body, errors, partial);

  read.text(data, 'company', 'Company', 100, true);
  read.text(data, 'role', 'Role', 120, true);
  read.text(data, 'location', 'Location', 100);
  read.text(data, 'source', 'Source', 60);
  read.text(data, 'contactName', 'Contact name', 100);
  read.text(data, 'notes', 'Notes', 2000);
  read.oneOf(data, 'workMode', 'Work mode', WORK_MODES);
  read.oneOf(data, 'status', 'Status', STAGE_KEYS);
  read.number(data, 'salaryMin', 'Minimum salary');
  read.number(data, 'salaryMax', 'Maximum salary');
  read.date(data, 'appliedAt', 'Applied date');
  read.date(data, 'nextFollowUpAt', 'Follow-up date');

  read.text(data, 'jobUrl', 'Job URL', 500);
  if (data.jobUrl) {
    try {
      const url = new URL(data.jobUrl);
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error('bad protocol');
    } catch {
      errors.jobUrl = 'Job URL must start with http:// or https://';
    }
  }

  read.text(data, 'contactEmail', 'Contact email', 120);
  if (data.contactEmail && !EMAIL_RE.test(data.contactEmail)) errors.contactEmail = 'Contact email is not valid';

  read.text(data, 'salaryCurrency', 'Currency', 3);
  if (data.salaryCurrency !== undefined) {
    if (data.salaryCurrency === '') delete data.salaryCurrency; // keep the default
    else if (!/^[A-Za-z]{3}$/.test(data.salaryCurrency)) errors.salaryCurrency = 'Currency must be a 3-letter code such as USD';
    else data.salaryCurrency = data.salaryCurrency.toUpperCase();
  }
  return { data, errors };
}

// Rules that compare two fields. `final` holds the values AFTER the update is applied.
export function checkApplicationCrossFields(final, errors) {
  if (final.appliedAt && final.nextFollowUpAt && final.nextFollowUpAt < final.appliedAt) {
    errors.nextFollowUpAt = 'Follow-up date cannot be before the applied date';
  }
  if (final.salaryMin != null && final.salaryMax != null && final.salaryMin > final.salaryMax) {
    errors.salaryMax = 'Maximum salary must be greater than or equal to the minimum';
  }
}

// ---------- Interview round ----------
export function parseInterviewInput(body, { partial = false } = {}) {
  const errors = {};
  const data = {};
  const read = reader(body, errors, partial);
  read.date(data, 'scheduledAt', 'Interview date and time', true);
  read.oneOf(data, 'type', 'Interview type', INTERVIEW_TYPES);
  read.oneOf(data, 'outcome', 'Outcome', INTERVIEW_OUTCOMES);
  read.text(data, 'interviewer', 'Interviewer', 100);
  read.text(data, 'prepNotes', 'Preparation notes', 2000);
  return { data, errors };
}

// ---------- Reminder ----------
export function parseReminderInput(body, { partial = false } = {}) {
  const errors = {};
  const data = {};
  const read = reader(body, errors, partial);
  read.text(data, 'title', 'Title', 150, true);
  read.date(data, 'dueAt', 'Due date', true);
  if (body.done !== undefined) {
    if (typeof body.done !== 'boolean') errors.done = 'Done must be true or false';
    else data.done = body.done;
  }
  return { data, errors };
}

export { DAY_MS };
