import { api } from './api.js';

export async function updateProfile(changes) {
  const { data } = await api.patch('/users/me', changes);
  return data.user;
}

export async function changePassword(currentPassword, newPassword) {
  await api.patch('/users/me/password', { currentPassword, newPassword });
}