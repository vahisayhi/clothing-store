// Route guard (layout route). The BACKEND enforces real permissions; this only decides what the UI shows.
//   <RequireRole />                  any logged-in user
//   <RequireRole roles={['ADMIN']} /> only these roles
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import ErrorState from '../components/ui/ErrorState.jsx';
import LoadingState from '../components/ui/LoadingState.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import ForbiddenPage from '../pages/ForbiddenPage.jsx';

export default function RequireRole({ roles }) {
  const { status, user, error, retry } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <LoadingState fullPage label="Checking your session…" />;
  if (status === 'error') {
    return <ErrorState fullPage title="We could not check your session" message={error?.message} onRetry={retry} />;
  }
  // Guests go to the login page and come back afterwards
  if (status === 'guest') return <Navigate to="/login" replace state={{ from: location }} />;

  if (roles && !roles.includes(user.role)) {
    // An admin on a customer-only page goes to the admin area; a customer on an admin page sees "403"
    return user.role === 'ADMIN' ? <Navigate to="/admin" replace /> : <ForbiddenPage />;
  }
  return <Outlet />;
}