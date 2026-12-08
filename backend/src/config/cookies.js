// Settings for the authentication cookie.
//  httpOnly: JavaScript in the browser cannot read it (protects the token from XSS)
//  sameSite: 'lax' blocks the cookie on cross-site POST/PATCH/DELETE (CSRF protection)
//  secure:   HTTPS only, enabled in production
import { env } from './env.js';

export const AUTH_COOKIE_NAME = 'token';

const baseOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.isProduction,
  path: '/',
};

const maxAgeMs = env.JWT_EXPIRES_DAYS * 24 * 60 * 60 * 1000;

export function setAuthCookie(res, token) {
  res.cookie(AUTH_COOKIE_NAME, token, { ...baseOptions, maxAge: maxAgeMs });
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE_NAME, baseOptions);
}