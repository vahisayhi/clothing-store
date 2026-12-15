import { useState } from 'react';
import useAction from '../../../hooks/useAction.js';
import { setProductStyles } from '../../../services/admin.service.js';
import Button from '../../ui/Button.jsx';

export default function ProductStylesEditor({ product, allStyles, onChanged }) {
  const saved = product.styles.map((style) => style.id);
  const [selected, setSelected] = useState(saved);
  const [status, setStatus] = useState(null);
  const { run, busy } = useAction();

  const changed = [...selected].sort().join('|') !== [...saved].sort().join('|');
  const toggle = (id) => {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
    setStatus(null);
  };

  async function save() {
    const result = await run(() => setProductStyles(product.id, selected));
    if (result.skipped) return;
    if (result.error) {
      setStatus({ tone: 'error', text: result.error.message });
      return;
    }
    setStatus({ tone: 'success', text: 'Styles saved.' });
    onChanged();
  }

  if (allStyles.length === 0) return <p className="field__hint">No styles exist yet. Create some on the Styles page first.</p>;

  return (
    <div className="admin-form">
      <div className="admin-checks__row">
        {allStyles.map((style) => (
          <label key={style.id} className="check">
            <input type="checkbox" checked={selected.includes(style.id)} onChange={() => toggle(style.id)} />
            <span>{style.name}</span>
          </label>
        ))}
      </div>
      {selected.length === 0 && <p className="field__hint">No style is assigned to this product.</p>}
      {status && (
        <p className={`inline-notice inline-notice--${status.tone}`} role={status.tone === 'error' ? 'alert' : 'status'}>{status.text}</p>
      )}
      <div className="admin-form__actions">
        <Button variant="secondary" loading={busy} disabled={!changed} onClick={save}>Save styles</Button>
      </div>
    </div>
  );
}