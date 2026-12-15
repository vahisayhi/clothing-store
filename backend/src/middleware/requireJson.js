// Requests that send a body must declare it as JSON. This is one of our CSRF defences:
// a plain HTML form cannot send application/json.
import { ApiError } from '../utils/ApiError.js';

const METHODS_WITH_BODY = ['POST', 'PUT', 'PATCH'];

export function requireJson(req, res, next) {
  const hasBody =
    Number(req.headers['content-length'] ?? 0) > 0 || req.headers['transfer-encoding'] !== undefined;

  if (METHODS_WITH_BODY.includes(req.method) && hasBody && !req.is('application/json')) {
    return next(new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Content-Type must be application/json.'));
  }
  next();
}