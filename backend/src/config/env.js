
import 'dotenv/config';
import { z } from 'zod';

const blankToUndefined = (value) => (value === '' ? undefined : value);
const optionalText = z.preprocess(blankToUndefined, z.string().optional());

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(5000),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    JWT_SECRET: z
      .string()
      .min(
        32,
        'JWT_SECRET must be at least 32 characters. Generate one with: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"',
      ),
    JWT_EXPIRES_DAYS: z.coerce.number().int().min(1).max(30).default(7),
    CLIENT_ORIGIN: z.string().url().default('http://localhost:5173'),
    OTP_SECRET: z
      .string()
      .min(
        32,
        'OTP_SECRET must be at least 32 characters. Generate one with: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"',
      ),
    OTP_IP_LIMIT: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).optional()),

    MAIL_TRANSPORT: z.enum(['smtp', 'gmail_api', 'capture']).default('smtp'),

    SMTP_HOST: optionalText,
    SMTP_PORT: z.preprocess(blankToUndefined, z.coerce.number().int().positive().optional()),
    SMTP_SECURE: z.preprocess((value) => value === 'true' || value === true, z.boolean()),
    SMTP_USER: optionalText,
    SMTP_PASS: optionalText,
    SMTP_FROM: optionalText,

    GOOGLE_CLIENT_ID: optionalText,
    GOOGLE_CLIENT_SECRET: optionalText,
    GOOGLE_REFRESH_TOKEN: optionalText,
    GMAIL_USER: optionalText,
  })
  .superRefine((value, ctx) => {
    if (value.NODE_ENV === 'production' && value.MAIL_TRANSPORT === 'capture') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'MAIL_TRANSPORT=capture is not allowed in production.',
        path: ['MAIL_TRANSPORT'],
      });
    }

    if (value.MAIL_TRANSPORT === 'gmail_api') {
      for (const key of [
        'GOOGLE_CLIENT_ID',
        'GOOGLE_CLIENT_SECRET',
        'GOOGLE_REFRESH_TOKEN',
        'GMAIL_USER',
      ]) {
        if (!value[key]) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `${key} is required when MAIL_TRANSPORT=gmail_api.`,
            path: [key],
          });
        }
      }
    }
  });

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error('\nInvalid environment configuration (check backend/.env):');
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  }
  console.error('');
  process.exit(1);
}

export const env = Object.freeze({
  ...parsed.data,
  isProduction: parsed.data.NODE_ENV === 'production',
  isDevelopment: parsed.data.NODE_ENV === 'development',
});
