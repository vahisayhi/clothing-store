import { useState } from 'react';
import useAction from '../../../hooks/useAction.js';
import { createImage, updateImage } from '../../../services/admin.service.js';
import { getFieldErrors } from '../../../services/api.js';
import { emptyImageForm, imageChanges, imageCreatePayload, toImageForm, validateImage } from '../../../utils/adminValidation.js';
import ProductThumb from '../../outfit/ProductThumb.jsx';
import Button from '../../ui/Button.jsx';
import SelectField from '../../ui/SelectField.jsx';
import TextField from '../../ui/TextField.jsx';

function colorOptions(colors, current) {
  const options = colors.map((name) => ({ value: name, label: name }));
  if (current && !colors.includes(current)) options.push({ value: current, label: `${current} (not a variant color)` });
  return options;
}

export default function ImageForm({ productId, productName, colors, image, onSaved }) {
  const editing = Boolean(image);
  const [form, setForm] = useState(() => (editing ? toImageForm(image) : emptyImageForm));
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
    const found = validateImage(form);
    setErrors(found);
    setStatus(null);
    if (Object.keys(found).length > 0) return;

    let changes = null;
    if (editing) {
      changes = imageChanges(image, form);
      if (Object.keys(changes).length === 0) {
        setStatus({ tone: 'info', text: 'There are no changes to save.' });
        return;
      }
    }

    const result = await run(() => (editing ? updateImage(image.id, changes) : createImage(productId, imageCreatePayload(form))));
    if (result.skipped) return;
    if (result.error) {
      const fieldErrors = getFieldErrors(result.error);
      setErrors(fieldErrors);
      setStatus({ tone: 'error', text: Object.keys(fieldErrors).length > 0 ? 'Please check the highlighted fields.' : result.error.message });
      return;
    }
    onSaved(editing ? 'Image saved.' : 'Image added.');
  }

  const previewUrl = form.url.trim();

  return (
    <form className="admin-form" onSubmit={onSubmit} noValidate aria-busy={busy}>
      {status && (
        <p className={`inline-notice inline-notice--${status.tone}`} role={status.tone === 'error' ? 'alert' : 'status'}>{status.text}</p>
      )}
      <div className="image-form">
        <div className="image-form__preview">
          <ProductThumb key={previewUrl} url={previewUrl || null} alt="" name={productName} />
        </div>
        <div className="form-grid">
          <TextField className="span-2" label="Image URL" name="url" value={form.url} onChange={onChange} error={errors.url} hint="A full https:// link, or a path on this site such as /products/essential-cotton-tee/studio-white.webp" />
          <SelectField
            label="Color"
            name="color"
            value={form.color}
            onChange={onChange}
            options={colorOptions(colors, form.color)}
            placeholder="Shared / all colors"
            error={errors.color}
            hint={colors.length === 0 ? 'Add variants first to assign colors.' : 'A color-specific image only shows when that color is selected. Shared images are the fallback.'}
          />
          <TextField label="Alt text (optional)" name="altText" value={form.altText} onChange={onChange} error={errors.altText} />
          <TextField label="Order (optional)" name="sortOrder" inputMode="numeric" value={form.sortOrder} onChange={onChange} error={errors.sortOrder} hint="Lower numbers come first." />
        </div>
      </div>
      <label className="check">
        <input
          type="checkbox"
          checked={form.isPrimary}
          disabled={editing && image.isPrimary}
          onChange={(event) => set('isPrimary', event.target.checked)}
        />
        <span>{editing && image.isPrimary ? 'This is the primary image' : 'Use as the primary image'}</span>
      </label>
      <div className="admin-form__actions">
        <Button type="submit" loading={busy}>{editing ? 'Save image' : 'Add image'}</Button>
      </div>
    </form>
  );
}