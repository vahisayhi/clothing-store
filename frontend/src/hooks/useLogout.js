import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

// Shared by the store header and the admin sidebar. A failed logout (for example no network) is reported, not hidden.
export default function useLogout() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const run = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      await logout();
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Could not log out. Please try again.');
    } finally {
      setBusy(false);
    }
  }, [logout, navigate]);

  return { logout: run, error, busy, clearError: () => setError('') };
}