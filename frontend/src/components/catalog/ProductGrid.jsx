import { PAGE_SIZE } from '../../config/catalog.js';
import ProductCard from '../product/ProductCard.jsx';

export default function ProductGrid({ products, busy = false }) {
  return (
    <div className={`product-grid${busy ? ' is-busy' : ''}`} aria-busy={busy}>
      {products.map((product) => <ProductCard key={product.id} product={product} />)}
    </div>
  );
}

export function ProductGridSkeleton({ count = PAGE_SIZE }) {
  return (
    <div role="status">
      <span className="visually-hidden">Loading products…</span>
      <div className="product-grid" aria-hidden="true">
        {Array.from({ length: count }, (_, index) => (
          <div key={index} className="product-skeleton">
            <div className="product-skeleton__media" />
            <span />
            <span />
          </div>
        ))}
      </div>
    </div>
  );
}