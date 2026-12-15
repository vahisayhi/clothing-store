import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatPrice } from '../../utils/format.js';

const MAX_SWATCHES = 4;

export default function ProductCard({ product }) {
  const { name, slug, price, image, category, inStock, colors = [] } = product;
  const [broken, setBroken] = useState(false);
  const showImage = Boolean(image?.url) && !broken;
  const hidden = colors.length - MAX_SWATCHES;

  return (
    <article className="product-card">
      <Link to={`/products/${slug}`} className="product-card__link">
        <div className="product-card__media">
          {showImage ? (
            <img src={image.url} alt={image.altText || name} width="600" height="800" loading="lazy" onError={() => setBroken(true)} />
          ) : (
            <span className="product-card__fallback" aria-hidden="true">{name.charAt(0)}</span>
          )}
          {!inStock && <span className="product-card__tag">Sold out</span>}
        </div>
        <div className="product-card__meta">
          {category && <p className="eyebrow">{category.name}</p>}
          <h3 className="product-card__name">{name}</h3>
          <p className="product-card__price">{formatPrice(price)}</p>
          {colors.length > 0 && (
            <ul className="product-card__swatches" aria-label="Available colours">
              {colors.slice(0, MAX_SWATCHES).map((color) => (
                <li key={color.name} className="product-card__swatch" style={color.hex ? { background: color.hex } : undefined} title={color.name}>
                  <span className="visually-hidden">{color.name}</span>
                </li>
              ))}
              {hidden > 0 && <li className="product-card__more">+{hidden}</li>}
            </ul>
          )}
        </div>
      </Link>
    </article>
  );
}