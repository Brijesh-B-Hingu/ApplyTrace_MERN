import mongoose from 'mongoose';
import { INTERVIEW_OUTCOMES, INTERVIEW_TYPES } from '../constants.js';

const interviewRoundSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    application: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', required: true },
    scheduledAt: { type: Date, required: true },
    type: { type: String, enum: INTERVIEW_TYPES, default: 'other' },
    interviewer: { type: String, trim: true, maxlength: 100, default: '' },
    prepNotes: { type: String, trim: true, maxlength: 2000, default: '' },
    outcome: { type: String, enum: INTERVIEW_OUTCOMES, default: 'pending' },
  },
  { timestamps: true }
);

interviewRoundSchema.index({ owner: 1, scheduledAt: 1 });
interviewRoundSchema.index({ application: 1, scheduledAt: 1 });

export default mongoose.model('InterviewRound', interviewRoundSchema);
