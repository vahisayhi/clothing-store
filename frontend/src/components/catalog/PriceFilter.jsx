import { useEffect, useState } from 'react';
import { MAX_PRICE } from '../../config/catalog.js';
import Button from '../ui/Button.jsx';
import TextField from '../ui/TextField.jsx';

const toText = (value) => (value === undefined ? '' : String(value));

function parse(text) {
  const trimmed = text.trim();
  if (!trimmed) return { value: undefined };
  if (!/^\d+$/.test(trimmed)) return { error: 'Enter whole numbers only.' };
  const value = Number(trimmed);
  return value > MAX_PRICE ? { error: 'That amount is too large.' } : { value };
}

export default function PriceFilter({ min, max, onApply }) {
  const [form, setForm] = useState({ min: toText(min), max: toText(max) });
  const [error, setError] = useState('');

  useEffect(() => {
    setForm({ min: toText(min), max: toText(max) });
    setError('');
  }, [min, max]);

  const onChange = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  const submit = (event) => {
    event.preventDefault();
    const low = parse(form.min);
    const high = parse(form.max);
    const problem = low.error || high.error || (low.value !== undefined && high.value !== undefined && low.value > high.value ? 'The minimum cannot be higher than the maximum.' : '');
    setError(problem);
    if (!problem) onApply({ minPrice: low.value, maxPrice: high.value });
  };

  return (
    <form className="filter-group price-filter" onSubmit={submit} noValidate>
      <p className="eyebrow">Price (₫)</p>
      <div className="price-filter__row">
        <TextField label="Min" name="min" inputMode="numeric" placeholder="0" value={form.min} onChange={onChange} />
        <TextField label="Max" name="max" inputMode="numeric" placeholder="Any" value={form.max} onChange={onChange} />
      </div>
      {error && <p className="field__error" role="alert">{error}</p>}
      <Button type="submit" variant="secondary" size="sm" block>Apply</Button>
    </form>
  );
}