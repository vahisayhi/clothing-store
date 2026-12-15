import { clearAuthCookie, setAuthCookie } from '../config/cookies.js';
import * as authService from '../services/auth.service.js';
import { sendSuccess } from '../utils/response.js';

const GENERIC_MESSAGE = 'If an account exists for this email, a code has been sent.';
const RETRY_AFTER_SECONDS = 60;

export async function register(req, res) {
  const { user, emailSent } = await authService.register(req.body);
  sendSuccess(res, { user, verificationRequired: true, emailSent }, { status: 201 });
}

export async function login(req, res) {
  const { user, token } = await authService.login(req.body);
  setAuthCookie(res, token);
  sendSuccess(res, { user });
}

export function logout(req, res) {
  clearAuthCookie(res);
  sendSuccess(res, null);
}

export function me(req, res) {
  sendSuccess(res, { user: req.user });
}

export async function verifyEmail(req, res) {
  await authService.verifyEmail(req.body.email, req.body.code);
  sendSuccess(res, { verified: true });
}

export async function resendVerification(req, res) {
  await authService.requestVerification(req.body.email);
  sendSuccess(res, { message: GENERIC_MESSAGE, retryAfterSeconds: RETRY_AFTER_SECONDS });
}

export async function forgotPassword(req, res) {
  await authService.requestPasswordReset(req.body.email);
  sendSuccess(res, { message: GENERIC_MESSAGE, retryAfterSeconds: RETRY_AFTER_SECONDS });
}

export async function verifyResetCode(req, res) {
  const resetToken = await authService.verifyResetCode(req.body.email, req.body.code);
  sendSuccess(res, { resetToken });
}

export async function resetPassword(req, res) {
  await authService.resetPassword(req.body);
  clearAuthCookie(res);
  sendSuccess(res, null);
}