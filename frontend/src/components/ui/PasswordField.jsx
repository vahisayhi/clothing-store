import { useId, useState } from 'react';

export default function PasswordField({ label, error, hint, id, ...inputProps }) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const messageId = `${fieldId}-message`;
  const [visible, setVisible] = useState(false);

  return (
    <div className={`field${error ? ' field--error' : ''}`}>
      <label htmlFor={fieldId} className="field__label">{label}</label>
      <div className="password-field">
        <input
          id={fieldId}
          className="input"
          type={visible ? 'text' : 'password'}
          aria-invalid={Boolean(error)}
          aria-describedby={error || hint ? messageId : undefined}
          {...inputProps}
        />
        <button type="button" className="password-field__toggle" aria-pressed={visible} onClick={() => setVisible((value) => !value)}>
          {visible ? 'Hide' : 'Show'}
        </button>
      </div>
      {error && <p id={messageId} className="field__error" role="alert">{error}</p>}
      {!error && hint && <p id={messageId} className="field__hint">{hint}</p>}
    </div>
  );
}