import { Link, NavLink } from 'react-router-dom';
import { ADMIN_LINKS } from '../../config/navigation.js';

export default function AdminSidebar({ open, onClose, user, onLogout, busy }) {
  return (
    <>
      <div className={`admin-overlay${open ? ' is-open' : ''}`} onClick={onClose} aria-hidden="true" />
      <aside className={`admin-sidebar${open ? ' is-open' : ''}`} aria-label="Admin navigation">
        <div className="admin-sidebar__head">
          <Link to="/admin" className="admin-sidebar__brand">Aicolate</Link>
          <p className="admin-sidebar__label">Admin</p>
        </div>
        <nav className="admin-sidebar__nav">
          {ADMIN_LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.end} className={({ isActive }) => `admin-sidebar__link${isActive ? ' active' : ''}`}>
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="admin-sidebar__foot">
          <p className="admin-sidebar__user">{user.fullName}</p>
          <Link to="/" className="admin-sidebar__link">View store</Link>
          <button type="button" className="admin-sidebar__link" onClick={onLogout} disabled={busy}>Log out</button>
        </div>
      </aside>
    </>
  );
}