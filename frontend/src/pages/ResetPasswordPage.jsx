import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AuthShell from '../components/auth/AuthShell.jsx';
import Button, { ButtonLink } from '../components/ui/Button.jsx';
import PasswordField from '../components/ui/PasswordField.jsx';
import { useResetFlow } from '../context/ResetFlowContext.jsx';
import usePageTitle from '../hooks/usePageTitle.js';
import { getFieldErrors } from '../services/api.js';
import { resetPassword } from '../services/auth.service.js';
import { validateNewPassword } from '../utils/authValidation.js';

export default function ResetPasswordPage() {
  usePageTitle('Choose a new password');
  const navigate = useNavigate();
  const flow = useResetFlow();
  const [form, setForm] = useState({ newPassword: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!flow.resetToken) {
    return (
      <AuthShell
        eyebrow="Account recovery"
        title="Start again"
        subtitle={formError || 'This reset session is missing or has expired. Request a new code to continue.'}
      >
        <ButtonLink to="/forgot-password" block>Request a new code</ButtonLink>
      </AuthShell>
    );
  }

  const onChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: '' }));
  };

  async function onSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    const found = validateNewPassword(form);
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      await resetPassword(flow.resetToken, form.newPassword);
      flow.clear();
      navigate('/login', { replace: true, state: { passwordReset: true } });
    } catch (failure) {
      if (failure.code === 'RESET_TOKEN_INVALID') {
        setFormError(failure.message);
        flow.clear();
        return;
      }
      setErrors(getFieldErrors(failure));
      setFormError(failure.message);
      setSubmitting(false);
    }
  }

  return (
    <AuthShell eyebrow="Account recovery" title="Choose a new password" subtitle="Your code was accepted. Set a new password for your account.">
      <form className="auth__form" onSubmit={onSubmit} noValidate aria-busy={submitting}>
        {formError && <p className="notice notice--error" role="alert">{formError}</p>}
        <PasswordField label="New password" name="newPassword" autoComplete="new-password" value={form.newPassword} onChange={onChange} error={errors.newPassword} hint="At least 8 characters, with a letter and a number." />
        <PasswordField label="Confirm new password" name="confirmPassword" autoComplete="new-password" value={form.confirmPassword} onChange={onChange} error={errors.confirmPassword} />
        <Button type="submit" block loading={submitting}>Update password</Button>
      </form>
    </AuthShell>
  );
}