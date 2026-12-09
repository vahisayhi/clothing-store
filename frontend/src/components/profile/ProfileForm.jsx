import { useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { getFieldErrors } from '../../services/api.js';
import { updateProfile } from '../../services/profile.service.js';
import { diffProfile, toProfileForm, validateProfile } from '../../utils/profileValidation.js';
import Button from '../ui/Button.jsx';
import TextArea from '../ui/TextArea.jsx';
import TextField from '../ui/TextField.jsx';

export default function ProfileForm() {
  const { user, updateUser } = useAuth();
  const [form, setForm] = useState(() => toProfileForm(user));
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

    const found = validateProfile(form);
    setErrors(found);
    setStatus(null);
    if (Object.keys(found).length > 0) return;

    const changes = diffProfile(user, form);
    if (Object.keys(changes).length === 0) {
      setStatus({ tone: 'info', text: 'There are no changes to save.' });
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const updated = await updateProfile(changes);
      updateUser(updated);
      setForm(toProfileForm(updated));
      setStatus({ tone: 'success', text: 'Your details have been saved.' });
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
      <TextField label="Email" name="email" type="email" value={user.email} readOnly disabled hint="Your email address cannot be changed here." />
      <TextField label="Full name" name="fullName" autoComplete="name" value={form.fullName} onChange={onChange} error={errors.fullName} />
      <TextField label="Phone (optional)" name="phone" type="tel" autoComplete="tel" value={form.phone} onChange={onChange} error={errors.phone} hint="For example 0912345678" />
      <TextArea label="Default shipping address (optional)" name="defaultAddress" autoComplete="street-address" rows={3} value={form.defaultAddress} onChange={onChange} error={errors.defaultAddress} hint="Used to prefill checkout." />
      <Button type="submit" loading={saving}>Save changes</Button>
    </form>
  );
}