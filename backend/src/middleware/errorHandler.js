// The single place where errors become HTTP responses.
// Response shape: { success: false, error: { code, message, details? } }
// Unexpected errors never leak internal details to the client in production.
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

// onDelete: Restrict makes PostgreSQL report SQLSTATE 23001, which Prisma does not map to P2003:
// it arrives as a raw connector error. Services pre-check dependencies; this is the safety net.
const isReferenceViolation = (err) => /violates RESTRICT setting|\b2300[13]\b/i.test(String(err?.message ?? ''));

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Something went wrong. Please try again later.';
  let details;

  if (err instanceof ApiError) {
    status = err.statusCode;
    code = err.code;
    message = err.message;
    details = err.details;
  } else if (err?.type === 'entity.parse.failed') {
    status = 400;
    code = 'INVALID_JSON';
    message = 'The request body is not valid JSON.';
  } else if (err?.type === 'entity.too.large') {
    status = 413;
    code = 'PAYLOAD_TOO_LARGE';
    message = 'The request body is too large.';
  } else if (err?.name === 'PrismaClientKnownRequestError' && typeof err.code === 'string') {
    if (err.code === 'P2002') {
      status = 409;
      code = 'CONFLICT';
      message = 'A record with these values already exists.';
    } else if (err.code === 'P2003') {
      status = 409;
      code = 'CONFLICT';
      message = 'This record is still referenced by other data.';
    } else if (err.code === 'P2025') {
      status = 404;
      code = 'NOT_FOUND';
      message = 'The requested record was not found.';
    }
  } else if (isReferenceViolation(err)) {
    status = 409;
    code = 'CONFLICT';
    message = 'This record is still referenced by other data and cannot be removed.';
  } else if (Number.isInteger(err?.status) && err.status >= 400 && err.status < 500 && err.expose) {
    status = err.status;
    code = 'BAD_REQUEST';
    message = 'The request could not be processed.';
  }

  if (status >= 500) {
    console.error(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`, err);
  }

  const error = { code, message };
  if (details !== undefined) error.details = details;
  if (status >= 500 && !env.isProduction) error.debug = String(err?.message ?? err);

  res.status(status).json({ success: false, error });
}