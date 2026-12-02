import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { config } from '../config/env.js';
import { ApiError } from './errorHandler.js';

// protect: reads the JWT from the HttpOnly cookie, loads the user and puts it on req.user.
export async function protect(req, res, next) {
  const token = req.cookies?.token;
  if (!token) throw new ApiError(401, 'Please log in to continue');

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch {
    throw new ApiError(401, 'Your session is invalid or has expired. Please log in again');
  }
  const user = await User.findById(payload.id);
  if (!user) throw new ApiError(401, 'This account no longer exists');
  req.user = user;
  next();
}

// restrictTo('admin') => only these roles may continue (403 otherwise).
export const restrictTo = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) throw new ApiError(403, 'You do not have permission to do that');
  next();
};
