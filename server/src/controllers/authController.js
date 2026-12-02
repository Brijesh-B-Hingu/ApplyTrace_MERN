import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { config } from '../config/env.js';
import { ApiError } from '../middleware/errorHandler.js';
import { EMAIL_RE, asText } from '../utils/validate.js';
import { STAGE_KEYS } from '../constants.js';

const cookieOptions = {
  httpOnly: true, // JavaScript in the browser cannot read the cookie (protects against XSS token theft)
  secure: config.isProd, // HTTPS only in production
  sameSite: config.cookieSameSite,
  maxAge: config.jwtExpiresDays * 24 * 60 * 60 * 1000,
};

function sendSession(res, user, status = 200) {
  const token = jwt.sign({ id: user._id }, config.jwtSecret, { expiresIn: `${config.jwtExpiresDays}d` });
  res.cookie('token', token, cookieOptions);
  res.status(status).json({ user: publicUser(user) });
}

export const publicUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  stages: user.stages.map((s) => ({ key: s.key, label: s.label })),
});

// POST /api/auth/register
export async function register(req, res) {
  const name = asText(req.body.name);
  const email = asText(req.body.email).toLowerCase();
  const password = typeof req.body.password === 'string' ? req.body.password : '';

  const errors = {};
  if (name.length < 2 || name.length > 60) errors.name = 'Name must be 2-60 characters';
  if (!EMAIL_RE.test(email)) errors.email = 'Enter a valid email address';
  if (password.length < 8 || password.length > 72 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    errors.password = 'Password must be 8-72 characters and include a letter and a number';
  }
  if (Object.keys(errors).length) throw new ApiError(400, 'Validation failed', errors);

  if (await User.exists({ email })) throw new ApiError(409, 'That email is already registered');

  // Role is NEVER taken from the request - everyone who registers is a normal user.
  const user = await User.create({ name, email, password, role: 'user' });
  sendSession(res, user, 201);
}

// POST /api/auth/login
export async function login(req, res) {
  const email = asText(req.body.email).toLowerCase();
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  if (!email || !password) throw new ApiError(400, 'Email and password are required');

  const user = await User.findOne({ email }).select('+password');
  // Same message for "unknown email" and "wrong password" so attackers learn nothing.
  if (!user || !(await user.comparePassword(password))) throw new ApiError(401, 'Invalid email or password');
  sendSession(res, user);
}

// POST /api/auth/logout
export function logout(req, res) {
  const { maxAge, ...clearOptions } = cookieOptions; // eslint-disable-line no-unused-vars
  res.clearCookie('token', clearOptions);
  res.json({ message: 'Logged out' });
}

// GET /api/auth/me
export function me(req, res) {
  res.json({ user: publicUser(req.user) });
}

// PUT /api/auth/stages  -> rename / reorder pipeline stages
export async function updateStages(req, res) {
  const stages = req.body.stages;
  const errors = {};
  if (!Array.isArray(stages) || stages.length !== STAGE_KEYS.length) {
    throw new ApiError(400, `Provide all ${STAGE_KEYS.length} stages`);
  }
  const seen = new Set();
  const clean = stages.map((s, i) => {
    const key = asText(s?.key);
    const label = asText(s?.label);
    if (!STAGE_KEYS.includes(key) || seen.has(key)) errors[`stages.${i}`] = 'Unknown or duplicate stage';
    seen.add(key);
    if (label.length < 1 || label.length > 30) errors[`stages.${i}`] = 'Stage names must be 1-30 characters';
    return { key, label };
  });
  if (Object.keys(errors).length) throw new ApiError(400, 'Validation failed', errors);

  req.user.stages = clean;
  await req.user.save();
  res.json({ user: publicUser(req.user) });
}
