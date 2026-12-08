// Controllers are thin: read the request, call the service, send the response.
import { clearAuthCookie, setAuthCookie } from '../config/cookies.js';
import * as authService from '../services/auth.service.js';
import { sendSuccess } from '../utils/response.js';

export async function register(req, res) {
  const { user, token } = await authService.register(req.body);
  setAuthCookie(res, token);
  sendSuccess(res, { user }, { status: 201 });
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
  sendSuccess(res, { user: req.user }); // req.user was loaded by the authenticate middleware
}