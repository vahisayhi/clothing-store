import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import NotificationBell from '../components/admin/notifications/NotificationBell.jsx';
import AdminSidebar from '../components/layout/AdminSidebar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { NotificationsProvider } from '../context/NotificationsContext.jsx';
import useLogout from '../hooks/useLogout.js';

export default function AdminLayout() {
  const { user } = useAuth();
  const { logout, error, busy } = useLogout();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);

  return (
    <NotificationsProvider>
      <div className="admin-shell">
        <a className="skip-link" href="#main">Skip to content</a>
        <AdminSidebar open={open} onClose={() => setOpen(false)} user={user} onLogout={logout} busy={busy} />
        <div className="admin-body">
          <div className="admin-topbar">
            <button type="button" className="menu-toggle" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}>
              <span /><span /><span />
            </button>
            <span className="admin-topbar__title">Aicolate Admin</span>
            <NotificationBell />
          </div>
          {error && <div className="notice notice--error" role="alert">{error}</div>}
          <main id="main" className="admin-main">
            <Outlet />
          </main>
        </div>
      </div>
    </NotificationsProvider>
  );
}