import { Link, Navigate, useNavigate } from 'react-router-dom';
import AuthShell from '../components/auth/AuthShell.jsx';
import OtpVerifyForm from '../components/auth/OtpVerifyForm.jsx';
import { useResetFlow } from '../context/ResetFlowContext.jsx';
import usePageTitle from '../hooks/usePageTitle.js';
import { forgotPassword, verifyResetCode } from '../services/auth.service.js';

export default function ForgotPasswordVerifyPage() {
  usePageTitle('Enter your code');
  const navigate = useNavigate();
  const flow = useResetFlow();

  if (!flow.email) return <Navigate to="/forgot-password" replace />;

  return (
    <AuthShell
      eyebrow="Account recovery"
      title="Enter your code"
      subtitle="If an account exists for this email, we have sent a 6-digit code."
      footer={<><Link to="/forgot-password">Use a different email</Link> · <Link to="/login">Back to log in</Link></>}
    >
      <OtpVerifyForm
        email={flow.email}
        initialSent
        submitLabel="Verify code"
        onVerify={async (code) => {
          const resetToken = await verifyResetCode(flow.email, code);
          flow.setToken(resetToken);
          navigate('/reset-password', { replace: true });
        }}
        onResend={() => forgotPassword(flow.email)}
      />
    </AuthShell>
  );
}