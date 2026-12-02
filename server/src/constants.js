// Shared constants. The stage KEYS are fixed (the code relies on them for metrics),
// but each user can rename and re-order the stage LABELS in Settings.
export const STAGE_KEYS = ['saved', 'applied', 'assessment', 'interview', 'offer', 'rejected', 'withdrawn'];

export const DEFAULT_STAGES = [
  { key: 'saved', label: 'Saved' },
  { key: 'applied', label: 'Applied' },
  { key: 'assessment', label: 'OA / Assessment' },
  { key: 'interview', label: 'Interview' },
  { key: 'offer', label: 'Offer' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'withdrawn', label: 'Withdrawn' },
];

// A company "responded" if the application reached one of these stages.
export const RESPONDED_STATUSES = ['assessment', 'interview', 'offer', 'rejected'];
// Closed applications no longer need follow-ups.
export const CLOSED_STATUSES = ['rejected', 'withdrawn'];

export const WORK_MODES = ['remote', 'hybrid', 'onsite', 'unspecified'];
export const INTERVIEW_TYPES = ['phone', 'technical', 'hr', 'onsite', 'assessment', 'other'];
export const INTERVIEW_OUTCOMES = ['pending', 'passed', 'failed', 'cancelled'];
