import { compact, validateName, validatePassword, validatePhone } from './validators.js';

export const toProfileForm = (user) => ({
  fullName: user.fullName ?? '',
  phone: user.phone ?? '',
  defaultAddress: user.defaultAddress ?? '',
});

function validateOptionalAddress(value) {
  const length = value.trim().length;
  if (length === 0) return '';
  if (length < 5) return 'Address must be at least 5 characters.';
  return length > 300 ? 'Address must be at most 300 characters.' : '';
}

export const validateProfile = (form) =>
  compact({
    fullName: validateName(form.fullName),
    phone: validatePhone(form.phone),
    defaultAddress: validateOptionalAddress(form.defaultAddress),
  });

export function diffProfile(user, form) {
  const changes = {};
  const fullName = form.fullName.trim();
  const phone = form.phone.trim();
  const defaultAddress = form.defaultAddress.trim();
  if (fullName !== user.fullName) changes.fullName = fullName;
  if (phone !== (user.phone ?? '')) changes.phone = phone || null;
  if (defaultAddress !== (user.defaultAddress ?? '')) changes.defaultAddress = defaultAddress || null;
  return changes;
}

export function validatePasswordChange(form) {
  const bytes = new TextEncoder().encode(form.newPassword).length;
  let confirmPassword = '';
  if (!form.confirmPassword) confirmPassword = 'Please confirm the new password.';
  else if (form.confirmPassword !== form.newPassword) confirmPassword = 'The passwords do not match.';

  return compact({
    currentPassword: form.currentPassword ? '' : 'Current password is required.',
    newPassword:
      validatePassword(form.newPassword) ||
      (bytes > 72 ? 'Password is too long (maximum 72 bytes).' : '') ||
      (form.newPassword === form.currentPassword ? 'The new password must be different from the current password.' : ''),
    confirmPassword,
  });
}