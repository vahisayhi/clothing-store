export default function FilterOptionList({ label, options, value, onChange }) {
  return (
    <fieldset className="filter-group">
      <legend className="eyebrow">{label}</legend>
      <ul>
        {options.map((option) => {
          const active = option.value === value;
          return (
            <li key={option.value}>
              <button
                type="button"
                className={`filter-option${active ? ' is-active' : ''}`}
                aria-pressed={active}
                onClick={() => onChange(active ? undefined : option.value)}
              >
                <span>{option.label}</span>
                {option.count !== undefined && <span className="filter-option__count">{option.count}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}