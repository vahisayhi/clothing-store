// Helpers that turn database situations into friendly ApiErrors.
import { ApiError } from './ApiError.js';

// An error that points at one field: details = [{ field, message, ...extra }]
export const fieldError = (status, code, message, field, extra = {}) =>
  new ApiError(status, code, message, [{ field, message, ...extra }]);

// Turns a Prisma unique-constraint error (P2002) into a specific 409.
// rules: [[textInTheConstraintName, code, message, field], ...]. Anything else is returned unchanged.
// Usage: catch (error) { throw translateUniqueError(error, RULES); }
export function translateUniqueError(error, rules) {
  if (error?.code !== 'P2002') return error;
  const raw = error.meta?.target;
  const target = (Array.isArray(raw) ? raw.join(',') : String(raw ?? '')).toLowerCase();
  for (const [part, code, message, field] of rules) {
    if (target.includes(part.toLowerCase())) return fieldError(409, code, message, field);
  }
  return error;
}