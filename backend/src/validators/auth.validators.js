import { z } from 'zod';
import { emailSchema, fullNameSchema, optionalPhoneSchema, passwordSchema } from './common.js';

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  fullName: fullNameSchema,
  phone: optionalPhoneSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string({ required_error: 'Password is required.', invalid_type_error: 'Password must be text.' })
    .min(1, 'Password is required.')
    .max(128, 'Password is too long.'),
});

export const otpCodeSchema = z
  .string({ required_error: 'Code is required.', invalid_type_error: 'Code must be text.' })
  .trim()
  .regex(/^\d{6}$/, 'Enter the 6-digit code.');

export const verifyOtpSchema = z.object({ email: emailSchema, code: otpCodeSchema });

export const emailOnlySchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z.object({
  resetToken: z
    .string({ required_error: 'Reset token is required.', invalid_type_error: 'Reset token must be text.' })
    .trim()
    .min(20, 'Reset token is invalid.')
    .max(128, 'Reset token is invalid.'),
  newPassword: passwordSchema,
});