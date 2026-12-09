// Login / Register are only for guests. Logged-in users are sent to where they were going (or their home).
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import LoadingState from '../components/ui/LoadingState.jsx';
import { useAuth } from '../context/AuthContext.jsx';

function destination(user, from) {
  const path = from ? `${from.pathname}${from.search ?? ''}` : null;
  const isAdminPath = path?.startsWith('/admin');
  if (user.role === 'ADMIN') return path && isAdminPath ? path : '/admin';
  return path && !isAdminPath ? path : '/';
}

export default function GuestOnly() {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <LoadingState fullPage label="Loading…" />;
  if (status === 'authenticated') return <Navigate to={destination(user, location.state?.from)} replace />;
  return <Outlet />;
}