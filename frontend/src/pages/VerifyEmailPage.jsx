import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import AuthShell from '../components/auth/AuthShell.jsx';
import OtpVerifyForm from '../components/auth/OtpVerifyForm.jsx';
import Button, { ButtonLink } from '../components/ui/Button.jsx';
import TextField from '../components/ui/TextField.jsx';
import usePageTitle from '../hooks/usePageTitle.js';
import { resendVerification, verifyEmail } from '../services/auth.service.js';
import { validateEmail } from '../utils/validators.js';

export default function VerifyEmailPage() {
  usePageTitle('Verify your email');
  const location = useLocation();
  const initial = location.state ?? {};
  const [email, setEmail] = useState(typeof initial.email === 'string' ? initial.email : '');
  const [draft, setDraft] = useState('');
  const [draftError, setDraftError] = useState('');
  const [verified, setVerified] = useState(false);

  if (verified) {
    return (
      <AuthShell eyebrow="All set" title="Email verified" subtitle="Your account is ready. Log in to start shopping.">
        <ButtonLink to="/login" state={{ verified: true }} block>Continue to log in</ButtonLink>
      </AuthShell>
    );
  }

  if (!email) {
    return (
      <AuthShell eyebrow="Verify your email" title="Enter your email" subtitle="We will use it to check your 6-digit code.">
        <form
          className="auth__form"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            const problem = validateEmail(draft);
            setDraftError(problem);
            if (!problem) setEmail(draft.trim().toLowerCase());
          }}
        >
          <TextField label="Email" name="email" type="email" autoComplete="email" value={draft} onChange={(event) => setDraft(event.target.value)} error={draftError} />
          <Button type="submit" block>Continue</Button>
        </form>
      </AuthShell>
    );
  }

  const notice = initial.sent === false ? 'We could not send the email just now. Press "Send a new code" to try again.' : null;

  return (
    <AuthShell
      eyebrow="Verify your email"
      title="Enter your code"
      subtitle="Type the 6-digit code we emailed you to activate your account."
      footer={<><Link to="/login">Back to log in</Link> · <Link to="/register">Use a different email</Link></>}
    >
      <OtpVerifyForm
        email={email}
        initialSent={initial.sent === true}
        initialNotice={notice}
        submitLabel="Verify email"
        onVerify={async (code) => {
          await verifyEmail(email, code);
          setVerified(true);
        }}
        onResend={() => resendVerification(email)}
      />
    </AuthShell>
  );
}