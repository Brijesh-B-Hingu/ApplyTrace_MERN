import mongoose from 'mongoose';

const reminderSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    application: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', required: true },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    dueAt: { type: Date, required: true },
    done: { type: Boolean, default: false },
  },
  { timestamps: true }
);

reminderSchema.index({ owner: 1, done: 1, dueAt: 1 });
reminderSchema.index({ application: 1 });

export default mongoose.model('Reminder', reminderSchema);
