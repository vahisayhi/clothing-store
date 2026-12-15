export const OTP_LENGTH = 6;
export const RESEND_SECONDS = 60;
export const CODE_LIFETIME_SECONDS = 300;

export const digitsOnly = (value, max = OTP_LENGTH) => String(value ?? '').replace(/\D/g, '').slice(0, max);

export const isCompleteCode = (value) => /^\d{6}$/.test(value);

export const emptyCells = () => Array(OTP_LENGTH).fill('');

export const cellsToCode = (cells) => cells.join('');

export function insertDigits(cells, index, input) {
  const digits = digitsOnly(input, OTP_LENGTH);
  if (!digits) return { cells, focus: index };
  const start = digits.length >= OTP_LENGTH ? 0 : index;
  const next = [...cells];
  let position = start;
  for (const digit of digits) {
    if (position >= OTP_LENGTH) break;
    next[position] = digit;
    position += 1;
  }
  return { cells: next, focus: Math.min(position, OTP_LENGTH - 1) };
}

export function formatClock(totalSeconds) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}