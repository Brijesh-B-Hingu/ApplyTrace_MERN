import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { DEFAULT_STAGES, STAGE_KEYS } from '../constants.js';

const stageSchema = new mongoose.Schema(
  {
    key: { type: String, enum: STAGE_KEYS, required: true },
    label: { type: String, required: true, trim: true, maxlength: 30 },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    // unique + lowercase => the same email can never be registered twice
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 120 },
    password: { type: String, required: true, minlength: 8, select: false }, // never returned by default
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    stages: { type: [stageSchema], default: () => DEFAULT_STAGES.map((s) => ({ ...s })) },
  },
  { timestamps: true }
);

// Hash the password whenever it is new or changed (cost 4 in tests only, to keep them fast).
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  const rounds = process.env.NODE_ENV === 'test' ? 4 : 12;
  this.password = await bcrypt.hash(this.password, rounds);
});

userSchema.methods.comparePassword = function (plain) {
  return bcrypt.compare(plain, this.password);
};

export default mongoose.model('User', userSchema);
