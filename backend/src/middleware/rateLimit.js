import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const handler = (req, res, next) =>
  next(new ApiError(429, 'TOO_MANY_REQUESTS', 'Too many attempts. Please wait a few minutes and try again.'));

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.isProduction ? 10 : 1000,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler,
});

export const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.OTP_IP_LIMIT ?? (env.isProduction ? 20 : 1000),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler,
});

