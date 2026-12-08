    import { z } from 'zod';
import { fullNameSchema, passwordSchema, phoneSchema } from './common.js';

// For PATCH: "" (or whitespace) and null mean "clear this field", undefined means "leave it alone".
const emptyToNull = (value) => (typeof value === 'string' && value.trim() === '' ? null : value);

const nullablePhoneSchema = z.preprocess(emptyToNull, phoneSchema.nullable().optional());

const nullableAddressSchema = z.preprocess(
  emptyToNull,
  z
    .string({ invalid_type_error: 'Address must be text.' })
    .trim()
    .min(5, 'Address must be at least 5 characters.')
    .max(300, 'Address must be at most 300 characters.')
    .nullable()
    .optional(),
);

// Only these three fields can be edited. Zod drops every other key, so id, email, role,
// isActive, createdAt and passwordHash sent by a client are ignored.
export const updateProfileSchema = z
  .object({
    fullName: fullNameSchema.optional(),
    phone: nullablePhoneSchema,
    defaultAddress: nullableAddressSchema,
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Please provide at least one field to update: fullName, phone or defaultAddress.',
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ required_error: 'Current password is required.', invalid_type_error: 'Current password must be text.' })
      .min(1, 'Current password is required.')
      .max(128, 'Current password is too long.'),
    newPassword: passwordSchema, // same policy as registration
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: 'The new password must be different from the current password.',
    path: ['newPassword'],
  });