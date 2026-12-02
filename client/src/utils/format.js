export const WORK_MODES = [
  { value: 'remote', label: 'Remote' },
  { value: 'hybrid', label: 'Hybrid' },
  { value: 'onsite', label: 'On-site' },
  { value: 'unspecified', label: 'Not specified' },
];
export const INTERVIEW_TYPES = [
  { value: 'phone', label: 'Phone screen' },
  { value: 'technical', label: 'Technical' },
  { value: 'hr', label: 'HR / Culture' },
  { value: 'onsite', label: 'On-site' },
  { value: 'assessment', label: 'Assessment' },
  { value: 'other', label: 'Other' },
];
export const OUTCOMES = [
  { value: 'pending', label: 'Pending' },
  { value: 'passed', label: 'Passed' },
  { value: 'failed', label: 'Failed' },
  { value: 'cancelled', label: 'Cancelled' },
];
export const DEFAULT_STAGES = [
  { key: 'saved', label: 'Saved' },
  { key: 'applied', label: 'Applied' },
  { key: 'assessment', label: 'OA / Assessment' },
  { key: 'interview', label: 'Interview' },
  { key: 'offer', label: 'Offer' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'withdrawn', label: 'Withdrawn' },
];

export const labelOf = (list, value) => list.find((x) => x.value === value)?.label || value;

// Date-only fields (applied date, follow-up) are stored at UTC midnight, so show them in UTC.
export const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '-';

// Interview times are real moments in time, so show them in the browser's time zone.
export const formatDateTime = (value) =>
  value ? new Date(value).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';

export const toDateInput = (value) => (value ? new Date(value).toISOString().slice(0, 10) : '');

export function toDateTimeLocal(value) {
  const d = value ? new Date(value) : new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function isOverdue(value) {
  if (!value) return false;
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return new Date(value).getTime() < todayUtc;
}

export function monthLabel(key) {
  const [year, month] = key.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });
}

export function formatSalary(app) {
  if (app.salaryMin == null && app.salaryMax == null) return '-';
  const n = (v) => Number(v).toLocaleString('en-IN');
  const cur = app.salaryCurrency || '';
  if (app.salaryMin != null && app.salaryMax != null) return `${cur} ${n(app.salaryMin)} - ${n(app.salaryMax)}`;
  return `${cur} ${n(app.salaryMin ?? app.salaryMax)}`;
}
