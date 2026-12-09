// Friendly client-side checks. They mirror the backend rules; the backend still validates everything.
export const validateEmail = (value) => {
  if (!value.trim()) return 'Email is required.';
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? '' : 'Please enter a valid email address.';
};

export const validateName = (value) => {
  const length = value.trim().length;
  if (length < 2) return 'Full name must be at least 2 characters.';
  return length > 100 ? 'Full name must be at most 100 characters.' : '';
};

export const validatePassword = (value) => {
  if (value.length < 8) return 'Password must be at least 8 characters.';
  return /[A-Za-z]/.test(value) && /\d/.test(value) ? '' : 'Password must contain at least one letter and one number.';
};

// Optional: empty is fine. Vietnamese numbers: 0912345678 or +84912345678
export const validatePhone = (value) =>
  !value.trim() || /^(?:\+84|0)\d{9}$/.test(value.trim()) ? '' : 'Enter a valid phone number, for example 0912345678.';

// { a: '', b: 'error' } -> { b: 'error' }
export const compact = (errors) => Object.fromEntries(Object.entries(errors).filter(([, message]) => message));