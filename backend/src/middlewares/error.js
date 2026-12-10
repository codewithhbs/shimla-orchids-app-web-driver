import { logger } from '../config/logger.js';
import { env } from '../config/env.js';

export const notFound = (req, res) => res.status(404).json({ success: false, message: 'Route not found' });

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  let status = err.status || 500;
  let message = err.message;
  if (err.name === 'ValidationError') status = 422;
  if (err.name === 'CastError') { status = 400; message = `Invalid ${err.path}`; }
  if (err.code === 11000) { status = 409; message = 'Already exists'; }
  if (err.name === 'MulterError') status = 400;
  if (status >= 500) {
    logger.error({ err }, 'Request failed');
    if (env.isProd) message = 'Server error';
  }
  res.status(status).json({ success: false, message, code: err.errorCode, details: err.details });
}
