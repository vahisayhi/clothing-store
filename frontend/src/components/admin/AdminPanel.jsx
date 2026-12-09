import { useEffect, useRef } from 'react';
import Button from '../ui/Button.jsx';

export default function AdminPanel({ title, onClose, children }) {
  const ref = useRef(null);

  useEffect(() => {
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, []);

  return (
    <section className="admin-panel" ref={ref} aria-label={title}>
      <div className="admin-panel__head">
        <h2>{title}</h2>
        <Button variant="link" onClick={onClose}>Close</Button>
      </div>
      {children}
    </section>
  );
}