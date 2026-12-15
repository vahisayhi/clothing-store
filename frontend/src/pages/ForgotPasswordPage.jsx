import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthShell from '../components/auth/AuthShell.jsx';
import Button from '../components/ui/Button.jsx';
import TextField from '../components/ui/TextField.jsx';
import { useResetFlow } from '../context/ResetFlowContext.jsx';
import usePageTitle from '../hooks/usePageTitle.js';
import { forgotPassword } from '../services/auth.service.js';
import { validateEmail } from '../utils/validators.js';

export default function ForgotPasswordPage() {
  usePageTitle('Forgot password');
  const navigate = useNavigate();
  const flow = useResetFlow();
  const [email, setEmail] = useState(flow.email);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event) {
    event.preventDefault();
    const problem = validateEmail(email);
    setError(problem);
    setFormError('');
    if (problem || submitting) return;

    setSubmitting(true);
    const address = email.trim().toLowerCase();
    try {
      await forgotPassword(address);
      flow.begin(address);
      navigate('/forgot-password/verify');
    } catch (failure) {
      setFormError(failure.message);
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      eyebrow="Account recovery"
      title="Forgot password"
      subtitle="Enter your email. If an account exists, we will send a 6-digit code."
      footer={<Link to="/login">Back to log in</Link>}
    >
      <form className="auth__form" onSubmit={onSubmit} noValidate>
        {formError && <p className="notice notice--error" role="alert">{formError}</p>}
        <TextField label="Email" name="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} error={error} />
        <Button type="submit" block loading={submitting}>Send code</Button>
      </form>
    </AuthShell>
  );
}