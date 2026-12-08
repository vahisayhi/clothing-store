import { z } from 'zod';
import { emailSchema, fullNameSchema, optionalPhoneSchema, passwordSchema } from './common.js';

// Note: there is deliberately no "role" field. Zod drops unknown keys, so a client
// that sends { role: "ADMIN" } is ignored.
export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  fullName: fullNameSchema,
  phone: optionalPhoneSchema,
});

// Login does not enforce password complexity: it only checks the password is present.
export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string({ required_error: 'Password is required.', invalid_type_error: 'Password must be text.' })
    .min(1, 'Password is required.')
    .max(128, 'Password is too long.'),
});