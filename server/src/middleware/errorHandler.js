import { config } from '../config/env.js';

// An error we throw on purpose, carrying an HTTP status code.
export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details; // optional { field: 'message' } map for forms
  }
}

// Runs when no route matched.
export function notFound(req, res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

// One place that turns every error into a clean JSON response.
// (Express 5 forwards errors from async handlers here automatically.)
export function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  let status = err.status || 500;
  let message = err.message;
  let errors = err.details;

  if (err.name === 'ValidationError' && err.errors) {
    status = 400;
    message = 'Validation failed';
    errors = Object.fromEntries(Object.entries(err.errors).map(([field, e]) => [field, e.message]));
  } else if (err.name === 'CastError') {
    status = 400;
    message = 'Invalid id or value';
  } else if (err.code === 11000) {
    status = 409;
    const field = Object.keys(err.keyPattern || {}).find((k) => k !== 'owner');
    message = field === 'email' ? 'That email is already registered' : field === 'jobUrl' ? 'You already track this job URL' : 'Duplicate value';
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Request body is not valid JSON';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    message = 'Request body is too large';
  }

  if (status >= 500) {
    console.error(err);
    if (config.isProd) message = 'Something went wrong on the server';
  }
  res.status(status).json({ message, ...(errors ? { errors } : {}) });
}
