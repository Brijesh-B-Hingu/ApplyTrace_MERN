import rateLimit from 'express-rate-limit';
import { config } from '../config/env.js';

const skipInTests = () => config.env === 'test';

// Slows down password guessing on login/register.
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTests,
  message: { message: 'Too many attempts. Please try again in 15 minutes.' },
});

// Generous limit for the rest of the API.
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 1000,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTests,
  message: { message: 'Too many requests. Please slow down.' },
});
