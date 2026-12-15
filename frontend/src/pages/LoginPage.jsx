import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import AuthShell from '../components/auth/AuthShell.jsx';
import Button from '../components/ui/Button.jsx';
import TextField from '../components/ui/TextField.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import usePageTitle from '../hooks/usePageTitle.js';
import { getFieldErrors } from '../services/api.js';
import { compact, validateEmail } from '../utils/validators.js';

function noticeFor(state) {
  if (state?.passwordReset) return 'Your password has been updated. Log in with your new password.';
  if (state?.verified) return 'Your email is verified. You can log in now.';
  if (state?.from) return 'Please log in to continue.';
  return null;
}

export default function LoginPage() {
  usePageTitle('Log in');
  const { login } = useAuth();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [unverified, setUnverified] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const onChange = (event) => setForm((f) => ({ ...f, [event.target.name]: event.target.value }));

  async function onSubmit(event) {
    event.preventDefault();
    const found = compact({ email: validateEmail(form.email), password: form.password ? '' : 'Password is required.' });
    setErrors(found);
    setFormError('');
    setUnverified(false);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      await login(form.email.trim(), form.password);
    } catch (error) {
      setErrors(getFieldErrors(error));
      setFormError(error.message);
      setUnverified(error.code === 'EMAIL_NOT_VERIFIED');
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Log in"
      notice={noticeFor(location.state)}
      footer={<>New to Aicolate? <Link to="/register" state={location.state}>Create an account</Link></>}
    >
      <form className="auth__form" onSubmit={onSubmit} noValidate>
        {formError && <p className="notice notice--error" role="alert">{formError}</p>}
        {unverified && (
          <p className="notice" role="status">
            <Link to="/verify-email" state={{ email: form.email.trim().toLowerCase() }}>Enter your verification code</Link>, or request a new one on that page.
          </p>
        )}
        <TextField label="Email" name="email" type="email" autoComplete="email" value={form.email} onChange={onChange} error={errors.email} />
        <TextField label="Password" name="password" type="password" autoComplete="current-password" value={form.password} onChange={onChange} error={errors.password} />
        <p className="auth__aux"><Link to="/forgot-password">Forgot password?</Link></p>
        <Button type="submit" block loading={submitting}>Log in</Button>
      </form>
    </AuthShell>
  );
}