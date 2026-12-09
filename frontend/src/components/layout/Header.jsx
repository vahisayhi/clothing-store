import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { accountLinks, PRIMARY_LINKS } from '../../config/navigation.js';
import { FREE_SHIPPING_THRESHOLD } from '../../config/shop.js';
import { useAuth } from '../../context/AuthContext.jsx';
import useLogout from '../../hooks/useLogout.js';
import { formatPrice } from '../../utils/format.js';
import UserMenu from './UserMenu.jsx';
import CartLink from './CartLink.jsx';

const navClass = ({ isActive }) => `nav-link${isActive ? ' active' : ''}`;

export default function Header() {
  const { status, user } = useAuth();
  const { logout, error, busy } = useLogout();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);

  // Lock page scroll while the mobile menu is open; Escape closes it
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => event.key === 'Escape' && setOpen(false);
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const showCart = user?.role !== 'ADMIN'; // the cart is a customer feature

  return (
    <>
      <div className="announcement">Complimentary shipping from {formatPrice(FREE_SHIPPING_THRESHOLD)}</div>
      <header className="site-header">
        <div className="container site-header__inner">
          <div className="site-header__left">
            <button type="button" className="menu-toggle" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}>
              <span /><span /><span />
            </button>
            <nav className="site-nav" aria-label="Primary">
              {PRIMARY_LINKS.map((link) => <NavLink key={link.to} to={link.to} className={navClass}>{link.label}</NavLink>)}
            </nav>
          </div>

          <Link to="/" className="brand" aria-label="Aicolate home">Aicolate</Link>

          <div className="site-actions">
            {status === 'authenticated' && <UserMenu user={user} onLogout={logout} busy={busy} />}
            {status !== 'authenticated' && status !== 'loading' && (
              <>
                <NavLink to="/login" className={navClass}>Log in</NavLink>
                <NavLink to="/register" className={(state) => `${navClass(state)} nav-link--hide-mobile`}>Register</NavLink>
              </>
            )}
            {showCart && <CartLink className={navClass} />}
          </div>
        </div>
        {error && <div className="notice notice--error" role="alert">{error}</div>}
      </header>

      {/* Mobile menu */}
      <div className={`drawer${open ? ' is-open' : ''}`} aria-hidden={!open}>
        <button type="button" className="drawer__overlay" aria-label="Close menu" tabIndex={open ? 0 : -1} onClick={() => setOpen(false)} />
        <div className="drawer__panel" role="dialog" aria-label="Menu">
          <div className="drawer__head">
            <span className="brand">Aicolate</span>
            <button type="button" className="drawer__close" tabIndex={open ? 0 : -1} onClick={() => setOpen(false)}>Close</button>
          </div>
          <nav className="drawer__nav" aria-label="Mobile">
            {PRIMARY_LINKS.map((link) => (
              <NavLink key={link.to} to={link.to} className="drawer__link" tabIndex={open ? 0 : -1}>{link.label}</NavLink>
            ))}
            {showCart && <CartLink className="drawer__link" tabIndex={open ? 0 : -1} />}
          </nav>
          <div className="drawer__sub">
            {status === 'authenticated' ? (
              <>
                <p className="eyebrow">{user.fullName}</p>
                {accountLinks(user).map((link) => (
                  <NavLink key={link.to} to={link.to} tabIndex={open ? 0 : -1}>{link.label}</NavLink>
                ))}
                <button type="button" onClick={logout} disabled={busy} tabIndex={open ? 0 : -1}>Log out</button>
              </>
            ) : (
              <>
                <NavLink to="/login" tabIndex={open ? 0 : -1}>Log in</NavLink>
                <NavLink to="/register" tabIndex={open ? 0 : -1}>Create an account</NavLink>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}