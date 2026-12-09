import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { accountLinks } from '../../config/navigation.js';

// "Nguyen Van An" -> "An"
const firstName = (fullName) => fullName.trim().split(/\s+/).pop();

export default function UserMenu({ user, onLogout, busy }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => ref.current && !ref.current.contains(event.target) && setOpen(false);
    const onKey = (event) => event.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="user-menu" ref={ref}>
      <button type="button" className="user-menu__button" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((v) => !v)}>
        {firstName(user.fullName)}
        <span className="user-menu__caret" aria-hidden="true" />
      </button>
      {open && (
        <div className="user-menu__panel">
          {accountLinks(user).map((link) => <Link key={link.to} to={link.to}>{link.label}</Link>)}
          <button type="button" onClick={onLogout} disabled={busy}>Log out</button>
        </div>
      )}
    </div>
  );
}