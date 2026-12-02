import mongoose from 'mongoose';
import { STAGE_KEYS, WORK_MODES } from '../constants.js';

const historySchema = new mongoose.Schema(
  {
    status: { type: String, enum: STAGE_KEYS, required: true },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const applicationSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Company is stored as an embedded snapshot (simple and enough for this MVP).
    company: { type: String, required: true, trim: true, maxlength: 100 },
    role: { type: String, required: true, trim: true, maxlength: 120 },
    jobUrl: { type: String, trim: true, maxlength: 500, default: '' },
    location: { type: String, trim: true, maxlength: 100, default: '' },
    workMode: { type: String, enum: WORK_MODES, default: 'unspecified' },
    salaryMin: { type: Number, min: 0, default: null },
    salaryMax: { type: Number, min: 0, default: null },
    salaryCurrency: { type: String, uppercase: true, trim: true, maxlength: 3, default: 'USD' },
    source: { type: String, trim: true, maxlength: 60, default: '' },
    contactName: { type: String, trim: true, maxlength: 100, default: '' },
    contactEmail: { type: String, trim: true, lowercase: true, maxlength: 120, default: '' },
    notes: { type: String, trim: true, maxlength: 2000, default: '' },
    status: { type: String, enum: STAGE_KEYS, default: 'applied' },
    statusHistory: { type: [historySchema], default: [] },
    appliedAt: { type: Date, default: null },
    nextFollowUpAt: { type: Date, default: null },
    archived: { type: Boolean, default: false },
    isDemo: { type: Boolean, default: false }, // true only for seeded demo records
  },
  { timestamps: true }
);

// Indexes that match how the app queries (always owner first, because every query is owner-scoped).
applicationSchema.index({ owner: 1, status: 1, appliedAt: -1 });
applicationSchema.index({ owner: 1, archived: 1, updatedAt: -1 });
applicationSchema.index({ owner: 1, company: 1 });
applicationSchema.index({ owner: 1, nextFollowUpAt: 1 });
// A user cannot track the same job URL twice (blank URLs are ignored by the partial filter).
applicationSchema.index(
  { owner: 1, jobUrl: 1 },
  { unique: true, partialFilterExpression: { jobUrl: { $type: 'string', $gt: '' } } }
);

export default mongoose.model('Application', applicationSchema);
