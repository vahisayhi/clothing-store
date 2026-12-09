import { useState } from 'react';
import useAction from '../../../hooks/useAction.js';
import { createStyle, updateStyle } from '../../../services/admin.service.js';
import { getFieldErrors } from '../../../services/api.js';
import { emptyStyleForm, styleChanges, styleCreatePayload, toStyleForm, validateStyle } from '../../../utils/adminValidation.js';
import Button from '../../ui/Button.jsx';
import TextArea from '../../ui/TextArea.jsx';
import TextField from '../../ui/TextField.jsx';

export default function StyleForm({ style, onSaved }) {
  const editing = Boolean(style);
  const [form, setForm] = useState(() => (editing ? toStyleForm(style) : emptyStyleForm));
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
    const found = validateStyle(form);
    setErrors(found);
    setStatus(null);
    if (Object.keys(found).length > 0) return;

    let changes = null;
    if (editing) {
      changes = styleChanges(style, form);
      if (Object.keys(changes).length === 0) {
        setStatus({ tone: 'info', text: 'There are no changes to save.' });
        return;
      }
    }

    const result = await run(() => (editing ? updateStyle(style.id, changes) : createStyle(styleCreatePayload(form))));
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
        <TextField label="Slug (optional)" name="slug" value={form.slug} onChange={onChange} error={errors.slug} hint={editing ? 'Changing the slug changes the style web address.' : 'Leave empty to generate it from the name.'} />
        <TextArea className="span-2" label="Description (optional)" name="description" rows={3} value={form.description} onChange={onChange} error={errors.description} />
      </div>
      <div className="admin-form__actions">
        <Button type="submit" loading={busy}>{editing ? 'Save style' : 'Create style'}</Button>
      </div>
    </form>
  );
}