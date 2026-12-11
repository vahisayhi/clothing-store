import { useRef, useState } from 'react';
import { OTP_LENGTH, cellsToCode, emptyCells, insertDigits } from '../../utils/otp.js';

export default function OtpInput({ onChange, disabled = false, label = 'Verification code' }) {
  const [cells, setCells] = useState(emptyCells);
  const refs = useRef([]);

  const commit = (next, focus) => {
    setCells(next);
    onChange(cellsToCode(next));
    if (focus !== undefined) refs.current[focus]?.focus();
  };

  const onInput = (index, raw) => {
    if (raw === '') {
      const next = [...cells];
      next[index] = '';
      commit(next);
      return;
    }
    const typed = cells[index] && raw.length === 2 ? raw.replace(cells[index], '') : raw;
    const result = insertDigits(cells, index, typed);
    if (result.cells !== cells) commit(result.cells, result.focus);
  };

  const onKeyDown = (index, event) => {
    if (event.key === 'Backspace' && !cells[index] && index > 0) {
      event.preventDefault();
      const next = [...cells];
      next[index - 1] = '';
      commit(next, index - 1);
    } else if (event.key === 'ArrowLeft' && index > 0) {
      refs.current[index - 1]?.focus();
    } else if (event.key === 'ArrowRight' && index < OTP_LENGTH - 1) {
      refs.current[index + 1]?.focus();
    }
  };

  const onPaste = (index, event) => {
    event.preventDefault();
    const result = insertDigits(cells, index, event.clipboardData.getData('text'));
    if (result.cells !== cells) commit(result.cells, result.focus);
  };

  return (
    <fieldset className="otp-field" disabled={disabled}>
      <legend className="field__label">{label}</legend>
      <div className="otp">
        {cells.map((value, index) => (
          <input
            key={index}
            ref={(element) => {
              refs.current[index] = element;
            }}
            className="input otp__cell"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            autoFocus={index === 0}
            aria-label={`Digit ${index + 1} of ${OTP_LENGTH}`}
            value={value}
            onChange={(event) => onInput(index, event.target.value)}
            onKeyDown={(event) => onKeyDown(index, event)}
            onPaste={(event) => onPaste(index, event)}
            onFocus={(event) => event.target.select()}
          />
        ))}
      </div>
    </fieldset>
  );
}