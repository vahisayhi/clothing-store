import { useRef, useState } from 'react';
import { getFieldErrors } from '../../services/api.js';
import { changePassword } from '../../services/profile.service.js';
import { validatePasswordChange } from '../../utils/profileValidation.js';
import Button from '../ui/Button.jsx';
import TextField from '../ui/TextField.jsx';

const EMPTY = { currentPassword: '', newPassword: '', confirmPassword: '' };

export default function ChangePasswordForm() {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const onChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: '' }));
    setStatus(null);
  };

  async function onSubmit(event) {
    event.preventDefault();
    if (savingRef.current) return;

    const found = validatePasswordChange(form);
    setErrors(found);
    setStatus(null);
    if (Object.keys(found).length > 0) return;

    savingRef.current = true;
    setSaving(true);
    try {
      await changePassword(form.currentPassword, form.newPassword);
      setForm(EMPTY);
      setStatus({ tone: 'success', text: 'Your password has been updated.' });
    } catch (failure) {
      const fieldErrors = getFieldErrors(failure);
      setErrors(fieldErrors);
      setStatus({
        tone: 'error',
        text: Object.keys(fieldErrors).length > 0 ? 'Please check the highlighted fields.' : failure.message,
      });
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <form className="account-form" onSubmit={onSubmit} noValidate aria-busy={saving}>
      {status && (
        <p className={`inline-notice inline-notice--${status.tone}`} role={status.tone === 'error' ? 'alert' : 'status'}>
          {status.text}
        </p>
      )}
      <TextField label="Current password" name="currentPassword" type="password" autoComplete="current-password" value={form.currentPassword} onChange={onChange} error={errors.currentPassword} />
      <TextField label="New password" name="newPassword" type="password" autoComplete="new-password" value={form.newPassword} onChange={onChange} error={errors.newPassword} hint="At least 8 characters, with a letter and a number." />
      <TextField label="Confirm new password" name="confirmPassword" type="password" autoComplete="new-password" value={form.confirmPassword} onChange={onChange} error={errors.confirmPassword} />
      <Button type="submit" loading={saving}>Update password</Button>
    </form>
  );
}