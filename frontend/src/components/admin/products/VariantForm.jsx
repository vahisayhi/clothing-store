import { useState } from 'react';
import useAction from '../../../hooks/useAction.js';
import { createVariant, updateVariant } from '../../../services/admin.service.js';
import { getFieldErrors } from '../../../services/api.js';
import { emptyVariantForm, toVariantForm, validateVariant, variantChanges, variantCreatePayload } from '../../../utils/adminValidation.js';
import { formatPrice } from '../../../utils/format.js';
import Button from '../../ui/Button.jsx';
import TextField from '../../ui/TextField.jsx';

export default function VariantForm({ productId, basePrice, variant, onSaved }) {
  const editing = Boolean(variant);
  const [form, setForm] = useState(() => (editing ? toVariantForm(variant) : emptyVariantForm));
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState(null);
  const { run, busy } = useAction();

  const set = (name, value) => {
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: '' }));
    setStatus(null);
  };
  const onChange = (event) => set(event.target.name, event.target.value);

  async function onSubmit(event) {
    event.preventDefault();
    const found = validateVariant(form);
    setErrors(found);
    setStatus(null);
    if (Object.keys(found).length > 0) return;

    let changes = null;
    if (editing) {
      changes = variantChanges(variant, form);
      if (Object.keys(changes).length === 0) {
        setStatus({ tone: 'info', text: 'There are no changes to save.' });
        return;
      }
    }

    const result = await run(() => (editing ? updateVariant(variant.id, changes) : createVariant(productId, variantCreatePayload(form))));
    if (result.skipped) return;
    if (result.error) {
      const fieldErrors = getFieldErrors(result.error);
      setErrors(fieldErrors);
      setStatus({ tone: 'error', text: Object.keys(fieldErrors).length > 0 ? 'Please check the highlighted fields.' : result.error.message });
      return;
    }
    onSaved(editing ? 'Variant saved.' : 'Variant created.');
  }

  return (
    <form className="admin-form" onSubmit={onSubmit} noValidate aria-busy={busy}>
      {status && (
        <p className={`inline-notice inline-notice--${status.tone}`} role={status.tone === 'error' ? 'alert' : 'status'}>{status.text}</p>
      )}
      <div className="form-grid form-grid--3">
        <TextField label="Color name" name="colorName" value={form.colorName} onChange={onChange} error={errors.colorName} />
        <TextField label="Color hex (optional)" name="colorHex" placeholder="#111111" value={form.colorHex} onChange={onChange} error={errors.colorHex} />
        <TextField label="Size" name="size" value={form.size} onChange={onChange} error={errors.size} />
        <TextField label="SKU" name="sku" value={form.sku} onChange={onChange} error={errors.sku} />
        <TextField label="Stock" name="stockQuantity" inputMode="numeric" value={form.stockQuantity} onChange={onChange} error={errors.stockQuantity} hint="Sets the exact stock quantity." />
        <TextField label="Price override (optional)" name="priceOverride" inputMode="numeric" value={form.priceOverride} onChange={onChange} error={errors.priceOverride} hint={`Empty uses the product price (${formatPrice(basePrice)}).`} />
      </div>
      <label className="check">
        <input type="checkbox" checked={form.isActive} onChange={(event) => set('isActive', event.target.checked)} />
        <span>Active (can be bought)</span>
      </label>
      <div className="admin-form__actions">
        <Button type="submit" loading={busy}>{editing ? 'Save variant' : 'Add variant'}</Button>
      </div>
    </form>
  );
}