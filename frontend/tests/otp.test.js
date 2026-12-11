import assert from 'node:assert/strict';
import test from 'node:test';
import { validateNewPassword } from '../src/utils/authValidation.js';
import { cellsToCode, digitsOnly, emptyCells, formatClock, insertDigits, isCompleteCode } from '../src/utils/otp.js';

test('digitsOnly strips non-digits and limits the length', () => {
  assert.equal(digitsOnly('12 34-56abc78'), '123456');
  assert.equal(digitsOnly(null), '');
});

test('leading zeros are preserved', () => {
  const result = insertDigits(emptyCells(), 0, '000123');
  assert.equal(cellsToCode(result.cells), '000123');
  assert.ok(isCompleteCode('000123'));
});

test('pasting 6 digits into any cell fills all cells', () => {
  const result = insertDigits(emptyCells(), 3, '654321');
  assert.equal(cellsToCode(result.cells), '654321');
  assert.equal(result.focus, 5);
});

test('typing one digit moves focus to the next cell', () => {
  const result = insertDigits(emptyCells(), 1, '7');
  assert.equal(result.cells[1], '7');
  assert.equal(result.focus, 2);
});

test('a partial paste fills from the focused cell', () => {
  const result = insertDigits(emptyCells(), 2, '12');
  assert.equal(cellsToCode(result.cells), '12');
  assert.deepEqual(result.cells, ['', '', '1', '2', '', '']);
});

test('non-digit input changes nothing', () => {
  const cells = emptyCells();
  assert.equal(insertDigits(cells, 0, 'abc').cells, cells);
});

test('a code is complete only with exactly 6 digits', () => {
  assert.equal(isCompleteCode('12345'), false);
  assert.equal(isCompleteCode('1234567'), false);
  assert.equal(isCompleteCode('12a456'), false);
  assert.equal(isCompleteCode('123456'), true);
});

test('formatClock renders m:ss and never goes negative', () => {
  assert.equal(formatClock(300), '5:00');
  assert.equal(formatClock(59), '0:59');
  assert.equal(formatClock(-4), '0:00');
});

test('new password validation: policy and confirmation', () => {
  assert.ok(validateNewPassword({ newPassword: 'short', confirmPassword: 'short' }).newPassword);
  assert.ok(validateNewPassword({ newPassword: 'onlyletters', confirmPassword: 'onlyletters' }).newPassword);
  assert.ok(validateNewPassword({ newPassword: 'Valid@12345', confirmPassword: '' }).confirmPassword);
  assert.ok(validateNewPassword({ newPassword: 'Valid@12345', confirmPassword: 'Other@12345' }).confirmPassword);
  assert.deepEqual(validateNewPassword({ newPassword: 'Valid@12345', confirmPassword: 'Valid@12345' }), {});
  assert.ok(validateNewPassword({ newPassword: `a1${'x'.repeat(80)}`, confirmPassword: `a1${'x'.repeat(80)}` }).newPassword);
});