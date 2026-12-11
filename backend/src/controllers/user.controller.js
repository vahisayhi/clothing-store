import { setAuthCookie } from '../config/cookies.js';
import * as userService from '../services/user.service.js';
import { sendSuccess } from '../utils/response.js';

export function getMe(req, res) {
  sendSuccess(res, { user: req.user });
}

export async function updateMe(req, res) {
  const user = await userService.updateProfile(req.user.id, req.body);
  sendSuccess(res, { user });
}

export async function changePassword(req, res) {
  const token = await userService.changePassword(req.user.id, req.body);
  setAuthCookie(res, token);
  sendSuccess(res, null);
}