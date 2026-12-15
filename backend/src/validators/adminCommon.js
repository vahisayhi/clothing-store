// Small building blocks shared by the admin validators.
import { z } from 'zod';

export const INT_MAX = 2147483647;

// "" / whitespace / null from a form means "not provided"
export const emptyToUndefined = (v) => (v === null || (typeof v === 'string' && v.trim() === '') ? undefined : v);
// "" / whitespace means "clear this field" (null)
export const emptyToNull = (v) => (typeof v === 'string' && v.trim() === '' ? null : v);
// A JSON number, or a string of digits ("12"). Anything else is left for Zod to reject.
export const digitsToNumber = (v) => (typeof v === 'string' && /^\d{1,12}$/.test(v.trim()) ? Number(v.trim()) : v);

export const idField = (label) =>
  z.preprocess(
    digitsToNumber,
    z
      .number({ required_error: `${label} is required.`, invalid_type_error: `${label} must be a whole number.` })
      .int(`${label} must be a whole number.`)
      .positive(`${label} must be a positive number.`)
      .max(INT_MAX, `${label} is too large.`),
  );

export const idParam = (name, label) =>
  z.object({
    [name]: z
      .string()
      .regex(/^\d{1,10}$/, `${label} must be a positive whole number.`)
      .transform(Number)
      .pipe(z.number().int().positive(`${label} must be a positive whole number.`).max(INT_MAX, `${label} is too large.`)),
  });

export const uniqueIdList = (label, max) =>
  z
    .array(idField(label), { required_error: `${label} is required.`, invalid_type_error: `${label} must be a list.` })
    .max(max, `${label} can have at most ${max} entries.`)
    .refine((ids) => new Set(ids).size === ids.length, `${label} must not contain duplicates.`);

export const intField = (label, { min, max }) =>
  z.preprocess(
    digitsToNumber,
    z
      .number({ required_error: `${label} is required.`, invalid_type_error: `${label} must be a whole number.` })
      .int(`${label} must be a whole number.`)
      .min(min, `${label} must be at least ${min}.`)
      .max(max, `${label} must be at most ${max}.`),
  );

export const oneOf = (label, values) =>
  z.enum(values, {
    errorMap: (issue, ctx) => ({
      message: ctx.data === undefined ? `${label} is required.` : `${label} must be one of: ${values.join(', ')}.`,
    }),
  });

export const boolField = (label) =>
  z.boolean({ required_error: `${label} is required.`, invalid_type_error: `${label} must be true or false.` });

// Query-string helpers
export const queryInt = (label, { min, max, fallback }) =>
  z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ invalid_type_error: `${label} must be a number.` })
      .int(`${label} must be a whole number.`)
      .min(min, `${label} must be at least ${min}.`)
      .max(max, `${label} must be at most ${max}.`)
      .default(fallback),
  );

export const queryId = (label) =>
  z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ invalid_type_error: `${label} must be a number.` })
      .int(`${label} must be a whole number.`)
      .positive(`${label} must be a positive number.`)
      .max(INT_MAX, `${label} is too large.`)
      .optional(),
  );

export const queryBool = (label) =>
  z.preprocess(
    emptyToUndefined,
    z
      .enum(['true', 'false'], { errorMap: () => ({ message: `${label} must be true or false.` }) })
      .transform((v) => v === 'true')
      .optional(),
  );

export const queryText = (label, max) =>
  z.preprocess(
    emptyToUndefined,
    z
      .string({ invalid_type_error: `${label} must be a single text value.` })
      .trim()
      .max(max, `${label} must be at most ${max} characters.`)
      .optional(),
  );

// PATCH bodies: at least one editable field must be present
export const atLeastOne = (data) => Object.values(data).some((v) => v !== undefined);
export const AT_LEAST_ONE = 'Please provide at least one field to update.';