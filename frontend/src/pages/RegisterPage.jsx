import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthShell from '../components/auth/AuthShell.jsx';
import Button from '../components/ui/Button.jsx';
import TextField from '../components/ui/TextField.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import usePageTitle from '../hooks/usePageTitle.js';
import { getFieldErrors } from '../services/api.js';
import { compact, validateEmail, validateName, validatePassword, validatePhone } from '../utils/validators.js';

export default function RegisterPage() {
  usePageTitle('Create an account');
  const { register } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const onChange = (event) => setForm((f) => ({ ...f, [event.target.name]: event.target.value }));

  async function onSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    const found = compact({
      fullName: validateName(form.fullName),
      email: validateEmail(form.email),
      phone: validatePhone(form.phone),
      password: validatePassword(form.password),
    });
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      const result = await register({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        password: form.password,
        ...(form.phone.trim() && { phone: form.phone.trim() }),
      });
      navigate('/verify-email', {
        replace: true,
        state: { email: result.user.email, sent: result.emailSent },
      });
    } catch (error) {
      setErrors(getFieldErrors(error));
      setFormError(error.message);
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      eyebrow="Join Aicolate"
      title="Create an account"
      subtitle="We will email you a 6-digit code to verify your address."
      footer={<>Already have an account? <Link to="/login" state={location.state}>Log in</Link></>}
    >
      <form className="auth__form" onSubmit={onSubmit} noValidate>
        {formError && <p className="notice notice--error" role="alert">{formError}</p>}
        <TextField label="Full name" name="fullName" autoComplete="name" value={form.fullName} onChange={onChange} error={errors.fullName} />
        <TextField label="Email" name="email" type="email" autoComplete="email" value={form.email} onChange={onChange} error={errors.email} />
        <TextField label="Phone (optional)" name="phone" type="tel" autoComplete="tel" value={form.phone} onChange={onChange} error={errors.phone} hint="For example 0912345678" />
        <TextField label="Password" name="password" type="password" autoComplete="new-password" value={form.password} onChange={onChange} error={errors.password} hint="At least 8 characters, with a letter and a number." />
        <Button type="submit" block loading={submitting}>Create account</Button>
      </form>
    </AuthShell>
  );
}