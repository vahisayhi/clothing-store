// Validates request parts with Zod schemas.
//   validate({ body: schema, query: schema, params: schema })
// Parsed (and cleaned) values are available as:
//   req.body            -> replaced by the parsed body
//   req.valid.query     -> parsed query string   (Express 5 makes req.query read-only)
//   req.valid.params    -> parsed route params
import { ApiError } from '../utils/ApiError.js';

function formatIssues(error) {
  const seen = new Set();
  const details = [];
  for (const issue of error.issues) {
    const field = issue.path.join('.') || 'body';
    if (seen.has(field)) continue; // one message per field is enough for the UI
    seen.add(field);
    details.push({ field, message: issue.message });
  }
  return details;
}

export function validate(schemas) {
  return (req, res, next) => {
    const details = [];
    req.valid = {};

    for (const source of ['params', 'query', 'body']) {
      const schema = schemas[source];
      if (!schema) continue;

      const input = source === 'body' ? (req.body ?? {}) : req[source];
      const result = schema.safeParse(input);

      if (!result.success) {
        details.push(...formatIssues(result.error));
        continue;
      }
      req.valid[source] = result.data;
      if (source === 'body') req.body = result.data;
    }

    if (details.length > 0) return next(ApiError.validation(details));
    next();
  };
}