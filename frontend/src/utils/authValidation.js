import { compact, validatePassword } from './validators.js';

export function validateNewPassword(form) {
  const bytes = new TextEncoder().encode(form.newPassword).length;
  let confirmPassword = '';
  if (!form.confirmPassword) confirmPassword = 'Please confirm the new password.';
  else if (form.confirmPassword !== form.newPassword) confirmPassword = 'The passwords do not match.';

  return compact({
    newPassword: validatePassword(form.newPassword) || (bytes > 72 ? 'Password is too long (maximum 72 bytes).' : ''),
    confirmPassword,
  });
}