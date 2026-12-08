import * as userService from '../services/user.service.js';
import { sendSuccess } from '../utils/response.js';

// req.user was loaded fresh from the database by the authenticate middleware
export function getMe(req, res) {
  sendSuccess(res, { user: req.user });
}

export async function updateMe(req, res) {
  const user = await userService.updateProfile(req.user.id, req.body);
  sendSuccess(res, { user });
}

export async function changePassword(req, res) {
  await userService.changePassword(req.user.id, req.body);
  sendSuccess(res, null);
}