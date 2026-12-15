import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MAX_CART_QUANTITY } from '../../config/shop.js';
import { formatPrice } from '../../utils/format.js';
import Button from '../ui/Button.jsx';

const BLOCKED_TEXT = {
  UNAVAILABLE: 'This item is no longer available. Please remove it.',
  OUT_OF_STOCK: 'This item is out of stock. Please remove it.',
};

export default function CartItem({ item, busy, error, onQuantity, onRemove }) {
  const { product, variant, quantity, unitPrice, subtotal, issue } = item;
  const [broken, setBroken] = useState(false);
  const blocked = issue === 'UNAVAILABLE' || issue === 'OUT_OF_STOCK';
  const max = Math.min(MAX_CART_QUANTITY, variant.stockQuantity);
  const url = `/products/${product.slug}`;
  const image = product.image;

  return (
    <li className={`cart-item${busy ? ' is-busy' : ''}`}>
      <Link to={url} className="cart-item__media" tabIndex={-1} aria-hidden="true">
        {image?.url && !broken && <img src={image.url} alt="" width="240" height="320" loading="lazy" onError={() => setBroken(true)} />}
      </Link>

      <div className="cart-item__body">
        <p className="eyebrow">{product.category.name}</p>
        <h3 className="cart-item__name"><Link to={url}>{product.name}</Link></h3>
        <p className="cart-item__meta">
          <span className="cart-item__dot" style={variant.colorHex ? { background: variant.colorHex } : undefined} aria-hidden="true" />
          {variant.colorName} · Size {variant.size}
        </p>
        <p className="cart-item__meta">{formatPrice(unitPrice)} each</p>

        {blocked && <p className="field__error" role="alert">{BLOCKED_TEXT[issue]}</p>}
        {issue === 'INSUFFICIENT_STOCK' && (
          <p className="field__error" role="alert">
            Only {variant.stockQuantity} available.{' '}
            <button type="button" className="inline-action" disabled={busy} onClick={() => onQuantity(variant.stockQuantity)}>
              Set to {variant.stockQuantity}
            </button>
          </p>
        )}
        {error && <p className="field__error" role="alert">{error}</p>}

        <div className="cart-item__controls">
          <div className="qty" role="group" aria-label={`Quantity of ${product.name}`}>
            <button type="button" aria-label="Decrease quantity" disabled={busy || blocked || quantity <= 1} onClick={() => onQuantity(quantity - 1)}>−</button>
            <output aria-live="polite">{quantity}</output>
            <button type="button" aria-label="Increase quantity" disabled={busy || blocked || quantity >= max} onClick={() => onQuantity(quantity + 1)}>+</button>
          </div>
          <Button variant="link" disabled={busy} onClick={onRemove}>Remove</Button>
        </div>
      </div>

      <p className="cart-item__total">{formatPrice(subtotal)}</p>
    </li>
  );
}