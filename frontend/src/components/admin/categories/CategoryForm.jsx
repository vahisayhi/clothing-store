import { useState } from 'react';
import useAction from '../../../hooks/useAction.js';
import { createCategory, updateCategory } from '../../../services/admin.service.js';
import { getFieldErrors } from '../../../services/api.js';
import { categoryChanges, categoryCreatePayload, emptyCategoryForm, toCategoryForm, validateCategory } from '../../../utils/adminValidation.js';
import { SLOT_LABELS } from '../../../utils/outfitLabels.js';
import Button from '../../ui/Button.jsx';
import SelectField from '../../ui/SelectField.jsx';
import TextArea from '../../ui/TextArea.jsx';
import TextField from '../../ui/TextField.jsx';

const SLOTS = Object.entries(SLOT_LABELS).map(([value, label]) => ({ value, label }));

export default function CategoryForm({ category, onSaved }) {
  const editing = Boolean(category);
  const [form, setForm] = useState(() => (editing ? toCategoryForm(category) : emptyCategoryForm));
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState(null);
  const { run, busy } = useAction();

  const onChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: '' }));
    setStatus(null);
  };

  async function onSubmit(event) {
    event.preventDefault();
    const found = validateCategory(form);
    setErrors(found);
    setStatus(null);
    if (Object.keys(found).length > 0) return;

    let changes = null;
    if (editing) {
      changes = categoryChanges(category, form);
      if (Object.keys(changes).length === 0) {
        setStatus({ tone: 'info', text: 'There are no changes to save.' });
        return;
      }
    }

    const result = await run(() => (editing ? updateCategory(category.id, changes) : createCategory(categoryCreatePayload(form))));
    if (result.skipped) return;
    if (result.error) {
      const fieldErrors = getFieldErrors(result.error);
      setErrors(fieldErrors);
      setStatus({ tone: 'error', text: Object.keys(fieldErrors).length > 0 ? 'Please check the highlighted fields.' : result.error.message });
      return;
    }
    onSaved(`“${result.value.name}” ${editing ? 'saved' : 'created'}.`);
  }

  return (
    <form className="admin-form" onSubmit={onSubmit} noValidate aria-busy={busy}>
      {status && (
        <p className={`inline-notice inline-notice--${status.tone}`} role={status.tone === 'error' ? 'alert' : 'status'}>{status.text}</p>
      )}
      <div className="form-grid">
        <TextField label="Name" name="name" value={form.name} onChange={onChange} error={errors.name} />
        <TextField label="Slug (optional)" name="slug" value={form.slug} onChange={onChange} error={errors.slug} hint={editing ? 'Changing the slug changes the category web address.' : 'Leave empty to generate it from the name.'} />
        <SelectField label="Outfit slot" name="outfitSlot" value={form.outfitSlot} onChange={onChange} options={SLOTS} placeholder="Choose a slot" error={errors.outfitSlot} hint="Tells the Outfit Finder what role its products play." />
        <TextField label="Image URL (optional)" name="imageUrl" value={form.imageUrl} onChange={onChange} error={errors.imageUrl} />
        <TextArea className="span-2" label="Description (optional)" name="description" rows={3} value={form.description} onChange={onChange} error={errors.description} />
      </div>
      <div className="admin-form__actions">
        <Button type="submit" loading={busy}>{editing ? 'Save category' : 'Create category'}</Button>
      </div>
    </form>
  );
}