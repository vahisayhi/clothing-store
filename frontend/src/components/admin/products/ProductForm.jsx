import { useState } from 'react';
import useAction from '../../../hooks/useAction.js';
import { getFieldErrors } from '../../../services/api.js';
import { createProduct, updateProduct } from '../../../services/admin.service.js';
import { emptyProductForm, productChanges, productCreatePayload, toProductForm, validateProduct } from '../../../utils/adminValidation.js';
import { formatPrice } from '../../../utils/format.js';
import { AUDIENCE_LABELS, OCCASION_LABELS, SEASON_LABELS } from '../../../utils/labels.js';
import Button from '../../ui/Button.jsx';
import SelectField from '../../ui/SelectField.jsx';
import TextArea from '../../ui/TextArea.jsx';
import TextField from '../../ui/TextField.jsx';

const toOptions = (labels) => Object.entries(labels).map(([value, label]) => ({ value, label }));
const AUDIENCES = toOptions(AUDIENCE_LABELS);
const SEASONS = toOptions(SEASON_LABELS);
const OCCASIONS = toOptions(OCCASION_LABELS);

export default function ProductForm({ product, categories, styles, onSaved }) {
  const editing = Boolean(product);
  const [form, setForm] = useState(() => (editing ? toProductForm(product) : emptyProductForm));
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState(null);
  const { run, busy } = useAction();

  const set = (name, value) => {
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: '' }));
    setStatus(null);
  };
  const onChange = (event) => set(event.target.name, event.target.value);
  const toggle = (name, value) => set(name, form[name].includes(value) ? form[name].filter((item) => item !== value) : [...form[name], value]);

  async function onSubmit(event) {
    event.preventDefault();
    const found = validateProduct(form);
    setErrors(found);
    setStatus(null);
    if (Object.keys(found).length > 0) return;

    let changes = null;
    if (editing) {
      changes = productChanges(product, form);
      if (Object.keys(changes).length === 0) {
        setStatus({ tone: 'info', text: 'There are no changes to save.' });
        return;
      }
    }

    const result = await run(() => (editing ? updateProduct(product.id, changes) : createProduct(productCreatePayload(form))));
    if (result.skipped) return;
    if (result.error) {
      const fieldErrors = getFieldErrors(result.error);
      setErrors(fieldErrors);
      setStatus({ tone: 'error', text: Object.keys(fieldErrors).length > 0 ? 'Please check the highlighted fields.' : result.error.message });
      return;
    }
    onSaved(result.value);
  }

  const categoryOptions = categories.map((category) => ({ value: String(category.id), label: category.name }));
  const priceHint = /^\d+$/.test(form.basePrice.trim()) ? `That is ${formatPrice(Number(form.basePrice))}` : 'Whole number in ₫';

  return (
    <form className="admin-form" onSubmit={onSubmit} noValidate aria-busy={busy}>
      {status && (
        <p className={`inline-notice inline-notice--${status.tone}`} role={status.tone === 'error' ? 'alert' : 'status'}>{status.text}</p>
      )}
      <div className="form-grid">
        <TextField className="span-2" label="Name" name="name" value={form.name} onChange={onChange} error={errors.name} />
        <TextField label="Slug (optional)" name="slug" value={form.slug} onChange={onChange} error={errors.slug} hint={editing ? 'Changing the slug changes the product web address.' : 'Leave empty to generate it from the name.'} />
        <TextField label="Base price (₫)" name="basePrice" inputMode="numeric" value={form.basePrice} onChange={onChange} error={errors.basePrice} hint={priceHint} />
        <SelectField label="Category" name="categoryId" value={form.categoryId} onChange={onChange} options={categoryOptions} placeholder="Choose a category" error={errors.categoryId} />
        <SelectField label="Audience" name="audience" value={form.audience} onChange={onChange} options={AUDIENCES} error={errors.audience} />
        <SelectField label="Season" name="season" value={form.season} onChange={onChange} options={SEASONS} error={errors.season} />
        <TextArea className="span-2" label="Description (optional)" name="description" rows={4} value={form.description} onChange={onChange} error={errors.description} />
      </div>

      <fieldset className="admin-checks">
        <legend className="field__label">Occasions</legend>
        <div className="admin-checks__row">
          {OCCASIONS.map((option) => (
            <label key={option.value} className="check">
              <input type="checkbox" checked={form.occasions.includes(option.value)} onChange={() => toggle('occasions', option.value)} />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
        {errors.occasions && <p className="field__error" role="alert">{errors.occasions}</p>}
      </fieldset>

      {!editing && styles.length > 0 && (
        <fieldset className="admin-checks">
          <legend className="field__label">Styles</legend>
          <div className="admin-checks__row">
            {styles.map((style) => (
              <label key={style.id} className="check">
                <input type="checkbox" checked={form.styleIds.includes(style.id)} onChange={() => toggle('styleIds', style.id)} />
                <span>{style.name}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="admin-checks__row">
        <label className="check">
          <input type="checkbox" checked={form.isActive} onChange={(event) => set('isActive', event.target.checked)} />
          <span>Visible in the store</span>
        </label>
        <label className="check">
          <input type="checkbox" checked={form.isFeatured} onChange={(event) => set('isFeatured', event.target.checked)} />
          <span>Featured on the home page</span>
        </label>
      </div>

      <div className="admin-form__actions">
        <Button type="submit" loading={busy}>{editing ? 'Save changes' : 'Create product'}</Button>
      </div>
    </form>
  );
}