import { Link } from 'react-router-dom';
import { LOW_STOCK_THRESHOLD } from '../../config/catalog.js';
import { formatPrice } from '../../utils/format.js';
import { SLOT_LABELS } from '../../utils/outfitLabels.js';
import Button from '../ui/Button.jsx';
import ProductThumb from './ProductThumb.jsx';

export default function OutfitItem({ item, loading, locked, onReplace }) {
  const { slot, product, variant, unitPrice } = item;
  const url = `/products/${product.slug}`;

  return (
    <li className="outfit-item">
      <Link to={url} className="outfit-item__media" tabIndex={-1} aria-hidden="true">
        <ProductThumb url={product.image?.url} alt="" name={product.name} />
      </Link>
      <p className="eyebrow">{SLOT_LABELS[slot] ?? slot}</p>
      <h4 className="outfit-item__name"><Link to={url}>{product.name}</Link></h4>
      <p className="outfit-item__meta">
        <span className="cart-item__dot" style={variant.colorHex ? { background: variant.colorHex } : undefined} aria-hidden="true" />
        {variant.colorName} · Size {variant.size}
      </p>
      {variant.stockQuantity <= LOW_STOCK_THRESHOLD && <p className="outfit-item__low">Only {variant.stockQuantity} left</p>}
      <p className="outfit-item__price">{formatPrice(unitPrice)}</p>
      <Button variant="link" className="outfit-item__replace" loading={loading} disabled={locked} onClick={onReplace}>
        Replace
      </Button>
    </li>
  );
}