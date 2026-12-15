import { useRef, useState } from 'react';
import useCountdown from '../../hooks/useCountdown.js';
import { CODE_LIFETIME_SECONDS, RESEND_SECONDS, formatClock, isCompleteCode } from '../../utils/otp.js';
import Button from '../ui/Button.jsx';
import OtpInput from './OtpInput.jsx';

export default function OtpVerifyForm({ email, initialSent = false, initialNotice = null, submitLabel, onVerify, onResend }) {
  const [code, setCode] = useState('');
  const [resetKey, setResetKey] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(initialNotice);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const lock = useRef(false);
  const cooldown = useCountdown(initialSent ? RESEND_SECONDS : 0);
  const expiry = useCountdown(initialSent ? CODE_LIFETIME_SECONDS : 0);
  const expired = expiry.started && expiry.remaining === 0;

  const clearInput = () => {
    setCode('');
    setResetKey((key) => key + 1);
  };

  async function submit(event) {
    event.preventDefault();
    if (lock.current) return;
    if (!isCompleteCode(code)) {
      setError('Enter all 6 digits of the code.');
      return;
    }
    lock.current = true;
    setSubmitting(true);
    setError('');
    setNotice(null);
    try {
      await onVerify(code);
    } catch (failure) {
      setError(failure.message);
      clearInput();
    } finally {
      lock.current = false;
      setSubmitting(false);
    }
  }

  async function resend() {
    if (lock.current || cooldown.active) return;
    lock.current = true;
    setResending(true);
    setError('');
    try {
      const data = await onResend();
      cooldown.start(data?.retryAfterSeconds ?? RESEND_SECONDS);
      expiry.start(CODE_LIFETIME_SECONDS);
      setNotice('A new code has been requested. Check your inbox and spam folder.');
      clearInput();
    } catch (failure) {
      setError(failure.message);
      if (failure.status === 429) cooldown.start(RESEND_SECONDS);
    } finally {
      lock.current = false;
      setResending(false);
    }
  }

  let timerText = 'Codes expire after 5 minutes.';
  if (expiry.started) timerText = expired ? 'This code has expired. Request a new one.' : `Code expires in ${formatClock(expiry.remaining)}`;

  return (
    <form className="auth__form" onSubmit={submit} noValidate aria-busy={submitting}>
      <p className="otp-email">Code sent to <strong>{email}</strong></p>
      {notice && <p className="notice" role="status">{notice}</p>}
      {error && <p className="notice notice--error" role="alert">{error}</p>}
      <OtpInput key={resetKey} onChange={setCode} disabled={submitting} />
      <p className={`otp-meta${expired ? ' otp-meta--expired' : ''}`}>{timerText}</p>
      <Button type="submit" block loading={submitting} disabled={!isCompleteCode(code)}>{submitLabel}</Button>
      <Button variant="link" className="otp-resend" loading={resending} disabled={cooldown.active || submitting} onClick={resend}>
        {cooldown.active ? `Send a new code in ${formatClock(cooldown.remaining)}` : 'Send a new code'}
      </Button>
    </form>
  );
}