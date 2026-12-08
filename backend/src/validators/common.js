// Reusable field rules. Later modules (profile, checkout) import these too.
import { z } from 'zod';

export const emailSchema = z
  .string({ required_error: 'Email is required.', invalid_type_error: 'Email must be text.' })
  .trim()
  .toLowerCase() // matches the database CHECK (email = lower(email))
  .min(1, 'Email is required.')
  .max(254, 'Email is too long.')
  .email('Please enter a valid email address.');

export const fullNameSchema = z
  .string({ required_error: 'Full name is required.', invalid_type_error: 'Full name must be text.' })
  .trim()
  .min(2, 'Full name must be at least 2 characters.')
  .max(100, 'Full name must be at most 100 characters.');

// Vietnamese numbers: 0912345678 or +84912345678
export const phoneSchema = z
  .string({ invalid_type_error: 'Phone number must be text.' })
  .trim()
  .regex(/^(?:\+84|0)\d{9}$/, 'Enter a valid phone number, for example 0912345678.');

// Empty string or null from a form means "not provided"
export const optionalPhoneSchema = z.preprocess(
  (value) => (value === '' || value === null ? undefined : value),
  phoneSchema.optional(),
);

// bcrypt only uses the first 72 bytes, so longer passwords are rejected.
export const passwordSchema = z
  .string({ required_error: 'Password is required.', invalid_type_error: 'Password must be text.' })
  .min(8, 'Password must be at least 8 characters.')
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Password is too long (maximum 72 bytes).')
  .refine(
    (value) => /[A-Za-z]/.test(value) && /\d/.test(value),
    'Password must contain at least one letter and one number.',
  );