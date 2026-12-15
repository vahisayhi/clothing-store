export function Stars({ value, label }) {
  const filled = Math.round(value);
  return (
    <span className="stars" role="img" aria-label={label ?? `${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={n <= filled ? 'stars__on' : 'stars__off'} aria-hidden="true">★</span>
      ))}
    </span>
  );
}

export function StarInput({ value, onChange, error, disabled }) {
  return (
    <div className={`field${error ? ' field--error' : ''}`}>
      <span className="field__label" id="rating-label">Your rating</span>
      <div className="star-input" role="radiogroup" aria-labelledby="rating-label">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} star${n === 1 ? '' : 's'}`}
            className={`star-input__star${n <= value ? ' is-on' : ''}`}
            disabled={disabled}
            onClick={() => onChange(n)}
          >
            ★
          </button>
        ))}
      </div>
      {error && <p className="field__error" role="alert">{error}</p>}
    </div>
  );
}