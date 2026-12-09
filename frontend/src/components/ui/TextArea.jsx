import { useId } from 'react';

export default function TextArea({ label, error, hint, id, className = '', ...props }) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const messageId = `${fieldId}-message`;

  return (
    <div className={`field${error ? ' field--error' : ''} ${className}`}>
      <label htmlFor={fieldId} className="field__label">{label}</label>
      <textarea
        id={fieldId}
        className="input textarea"
        aria-invalid={Boolean(error)}
        aria-describedby={error || hint ? messageId : undefined}
        {...props}
      />
      {error && <p id={messageId} className="field__error" role="alert">{error}</p>}
      {!error && hint && <p id={messageId} className="field__hint">{hint}</p>}
    </div>
  );
}