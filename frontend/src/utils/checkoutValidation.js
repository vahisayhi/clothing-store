export function validateReceiverName(value) {
  const length = value.trim().length;
  if (length < 2) return 'Receiver name must be at least 2 characters.';
  return length > 100 ? 'Receiver name must be at most 100 characters.' : '';
}

export function validateReceiverPhone(value) {
  if (!value.trim()) return 'Phone number is required.';
  return /^(?:\+84|0)\d{9}$/.test(value.trim()) ? '' : 'Enter a valid phone number, for example 0912345678.';
}

export function validateAddress(value) {
  const length = value.trim().length;
  if (length < 5) return 'Shipping address must be at least 5 characters.';
  return length > 300 ? 'Shipping address must be at most 300 characters.' : '';
}

export const validateNote = (value) => (value.trim().length > 500 ? 'Note must be at most 500 characters.' : '');