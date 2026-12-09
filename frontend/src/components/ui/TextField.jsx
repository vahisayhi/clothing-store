import { useId } from 'react';

// Label + input + error/hint, wired for screen readers. Pass normal input props (name, type, value, onChange...).
export default function TextField({ label, error, hint, id, className = '', ...inputProps }) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const messageId = `${fieldId}-message`;

  return (
    <div className={`field${error ? ' field--error' : ''} ${className}`}>
      <label htmlFor={fieldId} className="field__label">{label}</label>
      <input
        id={fieldId}
        className="input"
        aria-invalid={Boolean(error)}
        aria-describedby={error || hint ? messageId : undefined}
        {...inputProps}
      />
      {error && <p id={messageId} className="field__error" role="alert">{error}</p>}
      {!error && hint && <p id={messageId} className="field__hint">{hint}</p>}
    </div>
  );
}