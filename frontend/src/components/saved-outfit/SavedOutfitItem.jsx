import { Link } from 'react-router-dom';
import { formatPrice } from '../../utils/format.js';
import { SLOT_LABELS } from '../../utils/outfitLabels.js';
import ProductThumb from '../outfit/ProductThumb.jsx';

const ISSUE_TEXT = { UNAVAILABLE: 'No longer available', OUT_OF_STOCK: 'Out of stock' };

export default function SavedOutfitItem({ item }) {
  const { slot, product, variant, unitPrice, issue } = item;
  const url = `/products/${product.slug}`;
  const linkable = issue !== 'UNAVAILABLE';
  const media = <ProductThumb url={product.image?.url} alt="" name={product.name} />;

  return (
    <li className={`outfit-item${issue ? ' is-unavailable' : ''}`}>
      {linkable ? <Link to={url} className="outfit-item__media" tabIndex={-1} aria-hidden="true">{media}</Link> : <span className="outfit-item__media">{media}</span>}
      <p className="eyebrow">{SLOT_LABELS[slot] ?? slot}</p>
      <h3 className="outfit-item__name">{linkable ? <Link to={url}>{product.name}</Link> : product.name}</h3>
      {variant ? (
        <p className="outfit-item__meta">
          <span className="cart-item__dot" style={variant.colorHex ? { background: variant.colorHex } : undefined} aria-hidden="true" />
          {variant.colorName} · Size {variant.size}
        </p>
      ) : (
        <p className="outfit-item__low">{ISSUE_TEXT[issue] ?? 'Unavailable'}</p>
      )}
      <p className="outfit-item__price">{formatPrice(unitPrice)}</p>
    </li>
  );
}