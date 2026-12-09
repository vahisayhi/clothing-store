import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { LOW_STOCK_THRESHOLD } from '../../config/catalog.js';
import { formatPrice } from '../../utils/format.js';
import { AUDIENCE_LABELS, OCCASION_LABELS, SEASON_LABELS } from '../../utils/labels.js';
import AddToCart from './AddToCart.jsx';
export default function ProductInfo({ product }) {
  const variantMap = useMemo(() => new Map(product.variants.map((v) => [`${v.colorName}|${v.size}`, v])), [product.variants]);
  const lookup = (colorName, size) => variantMap.get(`${colorName}|${size}`);

  const [color, setColor] = useState(() => product.colors.find((c) => c.inStock)?.name ?? product.colors[0]?.name ?? null);
  const [size, setSize] = useState(null);

  const onlySize = product.sizes.length === 1 ? product.sizes[0].size : null;
  const activeSize = size ?? onlySize;
  const selected = color && activeSize ? lookup(color, activeSize) : undefined;
  const sizeOptions = product.sizes.map(({ size: value }) => ({ size: value, available: Boolean(color && lookup(color, value)?.inStock) }));

  const chooseColor = (name) => {
    setColor(name);
    if (size && !lookup(name, size)?.inStock) setSize(null);
  };

  const { min, max } = product.priceRange;
  let priceText = formatPrice(product.price);
  if (selected) priceText = formatPrice(selected.price);
  else if (min !== max) priceText = `${formatPrice(min)} – ${formatPrice(max)}`;

  let status = { tone: 'hint', text: 'Select a colour and size' };
  if (!product.inStock) status = { tone: 'out', text: 'Sold out' };
  else if (color && !activeSize) status = { tone: 'hint', text: 'Select a size' };
  else if (activeSize && !selected?.inStock) status = { tone: 'out', text: 'This combination is sold out' };
  else if (selected && selected.stockQuantity <= LOW_STOCK_THRESHOLD) status = { tone: 'low', text: `Only ${selected.stockQuantity} left` };
  else if (selected) status = { tone: 'ok', text: 'In stock' };

  return (
    <div className="product-info">
      <p className="eyebrow">{product.category.name}</p>
      <h1 className="product-info__title">{product.name}</h1>
      <p className="product-info__price">{priceText}</p>
      {product.description && <p className="product-info__description">{product.description}</p>}

      {product.colors.length > 0 && (
        <div className="option-group">
          <p className="option-group__label">
            <span className="eyebrow">Colour</span>
            <span className="option-group__value">{color}</span>
          </p>
          <div className="swatches" role="group" aria-label="Colour">
            {product.colors.map((item) => (
              <button
                key={item.name}
                type="button"
                className={`swatch${item.name === color ? ' is-selected' : ''}${item.inStock ? '' : ' is-unavailable'}`}
                style={item.hex ? { background: item.hex } : undefined}
                disabled={!item.inStock}
                aria-pressed={item.name === color}
                aria-label={item.inStock ? item.name : `${item.name}, sold out`}
                title={item.inStock ? item.name : `${item.name} (sold out)`}
                onClick={() => chooseColor(item.name)}
              />
            ))}
          </div>
        </div>
      )}

      {product.sizes.length > 0 && (
        <div className="option-group">
          <p className="option-group__label">
            <span className="eyebrow">Size</span>
            <span className="option-group__value">{activeSize}</span>
          </p>
          <div className="sizes" role="group" aria-label="Size">
            {sizeOptions.map((item) => (
              <button
                key={item.size}
                type="button"
                className={`size-option${item.size === activeSize ? ' is-selected' : ''}`}
                disabled={!item.available}
                aria-pressed={item.size === activeSize}
                aria-label={item.available ? `Size ${item.size}` : `Size ${item.size}, unavailable`}
                onClick={() => setSize(item.size)}
              >
                {item.size}
              </button>
            ))}
          </div>
        </div>
      )}

      <p className={`product-info__status product-info__status--${status.tone}`} role="status">{status.text}</p>
      {selected && <p className="product-info__sku">SKU {selected.sku}</p>}
            <AddToCart variant={selected?.inStock ? selected : null} />

      <dl className="product-facts">
        <div><dt className="eyebrow">For</dt><dd>{AUDIENCE_LABELS[product.audience] ?? product.audience}</dd></div>
        <div><dt className="eyebrow">Season</dt><dd>{SEASON_LABELS[product.season] ?? product.season}</dd></div>
        {product.occasions.length > 0 && (
          <div><dt className="eyebrow">Occasions</dt><dd>{product.occasions.map((o) => OCCASION_LABELS[o] ?? o).join(', ')}</dd></div>
        )}
      </dl>

      {product.styles.length > 0 && (
        <div className="product-info__styles">
          <p className="eyebrow">Styles</p>
          <ul>
            {product.styles.map((style) => (
              <li key={style.id}><Link className="chip" to={`/products?style=${style.slug}`}>{style.name}</Link></li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}