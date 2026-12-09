import { Link } from 'react-router-dom';
import { formatPrice } from '../../utils/format.js';
import { SLOT_LABELS } from '../../utils/outfitLabels.js';
import ProductThumb from './ProductThumb.jsx';

export default function ProductSuggestions({ products }) {
  return (
    <ul className="suggestions">
      {products.map((entry) => {
        const { product, variants } = entry;
        const url = `/products/${product.slug}`;
        const sizes = [...new Set(variants.map((variant) => variant.size))];
        return (
          <li key={product.id} className="suggestion">
            <Link to={url} className="suggestion__media" tabIndex={-1} aria-hidden="true">
              <ProductThumb url={product.image?.url} alt="" name={product.name} />
            </Link>
            <p className="eyebrow">{SLOT_LABELS[entry.slot] ?? entry.slot}</p>
            <h3 className="suggestion__name"><Link to={url}>{product.name}</Link></h3>
            <p className="suggestion__price">From {formatPrice(entry.price)}</p>
            {sizes.length > 0 && <p className="suggestion__meta">Sizes: {sizes.join(', ')}</p>}
            {entry.reasons?.length > 0 && <p className="suggestion__meta">{entry.reasons[0]}</p>}
          </li>
        );
      })}
    </ul>
  );
}