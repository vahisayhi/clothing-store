import { useId } from 'react';

export default function SelectField({ label, name, value, onChange, options, placeholder, error, hint }) {
  const id = useId();
  const messageId = `${id}-message`;

  return (
    <div className={`field${error ? ' field--error' : ''}`}>
      <label htmlFor={id} className="field__label">{label}</label>
      <select
        id={id}
        name={name}
        className="input select"
        value={value}
        onChange={onChange}
        aria-invalid={Boolean(error)}
        aria-describedby={error || hint ? messageId : undefined}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      {error && <p id={messageId} className="field__error" role="alert">{error}</p>}
      {!error && hint && <p id={messageId} className="field__hint">{hint}</p>}
    </div>
  );
}