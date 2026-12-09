import { AUDIENCE_CHOICES, EXTRA_OPTIONS, NEED_OPTIONS, SEASON_CHOICES } from '../../utils/outfitLabels.js';
import { OCCASION_LABELS } from '../../utils/labels.js';
import { formatPrice } from '../../utils/format.js';
import { budgetValue, validateBudget } from '../../utils/outfitUtils.js';
import Button from '../ui/Button.jsx';
import SelectField from '../ui/SelectField.jsx';
import TextField from '../ui/TextField.jsx';

const OCCASION_CHOICES = Object.entries(OCCASION_LABELS).map(([value, label]) => ({ value, label }));

export default function OutfitFinderForm({ form, errors, styles, onChange, onToggleExtra, onSubmit, loading }) {
  const styleOptions = (styles.data ?? []).map((style) => ({ value: String(style.id), label: style.name }));
  const budgetPreview = form.budget && !validateBudget(form.budget) ? `That is ${formatPrice(budgetValue(form.budget))}` : 'Whole number in ₫, for example 2000000';

  return (
    <form className="finder__form" onSubmit={onSubmit} noValidate aria-busy={loading}>
      <TextField label="Budget (₫)" name="budget" inputMode="numeric" autoComplete="off" placeholder="2000000" value={form.budget} onChange={onChange} error={errors.budget} hint={budgetPreview} />
      <SelectField label="I am looking for" name="need" value={form.need} onChange={onChange} options={NEED_OPTIONS} error={errors.need} />

      {form.need === 'OUTFIT' && (
        <fieldset className="finder__extras">
          <legend className="field__label">Optional extras</legend>
          {EXTRA_OPTIONS.map((option) => (
            <label key={option.value} className="check">
              <input type="checkbox" checked={form.extras.includes(option.value)} onChange={() => onToggleExtra(option.value)} />
              <span>{option.label}</span>
            </label>
          ))}
          {errors.extras && <p className="field__error" role="alert">{errors.extras}</p>}
          <p className="field__hint">Added only if they fit your budget.</p>
        </fieldset>
      )}

      <SelectField label="Style (optional)" name="styleId" value={form.styleId} onChange={onChange} options={styleOptions} placeholder="No preference" error={errors.styleId} hint={styles.error ? 'Styles could not be loaded. You can still search without one.' : 'A preference: matching pieces rank first.'} />
      <SelectField label="Occasion (optional)" name="occasion" value={form.occasion} onChange={onChange} options={OCCASION_CHOICES} placeholder="Any occasion" error={errors.occasion} />
      <SelectField label="Season (optional)" name="season" value={form.season} onChange={onChange} options={SEASON_CHOICES} placeholder="Any season" error={errors.season} />
      <SelectField label="For (optional)" name="audience" value={form.audience} onChange={onChange} options={AUDIENCE_CHOICES} placeholder="Everyone" error={errors.audience} hint="Unisex pieces are always included." />

      <Button type="submit" block loading={loading}>Find my outfit</Button>
    </form>
  );
}