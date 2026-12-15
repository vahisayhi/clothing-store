import { Link } from 'react-router-dom';
import { formatPrice } from '../../utils/format.js';
import { SLOT_LABELS } from '../../utils/outfitLabels.js';
import Button from '../ui/Button.jsx';
import ProductThumb from './ProductThumb.jsx';

export default function ReplacePanel({ slot, data, onChoose, onClose }) {
  const label = (SLOT_LABELS[slot] ?? slot).toLowerCase();

  return (
    <section className="replace-panel" aria-label={`Replace ${label}`}>
      <div className="replace-panel__head">
        <h4>Replace the {label}</h4>
        <Button variant="link" onClick={onClose}>Close</Button>
      </div>

      {data.alternatives.length === 0 ? (
        <p className="inline-notice" role="status">
          {data.message ?? 'There is no other piece that fits.'}
          {data.suggestedMinimumBudget ? ` The outfit would need at least ${formatPrice(data.suggestedMinimumBudget)}.` : ''}
        </p>
      ) : (
        <ul className="replace-list">
          {data.alternatives.map((alternative) => {
            const { replacement, outfit } = alternative;
            return (
              <li key={`${replacement.product.id}-${replacement.variant.id}`} className="replace-row">
                <span className="replace-row__media"><ProductThumb url={replacement.product.image?.url} alt="" name={replacement.product.name} /></span>
                <div className="replace-row__info">
                  <p className="replace-row__name"><Link to={`/products/${replacement.product.slug}`}>{replacement.product.name}</Link></p>
                  <p className="replace-row__meta">{replacement.variant.colorName} · Size {replacement.variant.size} · {formatPrice(replacement.unitPrice)}</p>
                  <p className="replace-row__meta">Outfit total {formatPrice(outfit.totalPrice)} · {formatPrice(outfit.remainingBudget)} remaining</p>
                </div>
                <Button size="sm" variant="secondary" onClick={() => onChoose(alternative)}>Use this</Button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}