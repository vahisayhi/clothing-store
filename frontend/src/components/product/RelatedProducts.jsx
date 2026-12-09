import useAsync from '../../hooks/useAsync.js';
import { getRelatedProducts } from '../../services/product.service.js';
import SectionHeading from '../ui/SectionHeading.jsx';
import ProductGrid from '../catalog/ProductGrid.jsx';

export default function RelatedProducts({ slug }) {
  const { data } = useAsync((signal) => getRelatedProducts(slug, 4, signal), [slug]);
  if (!data || data.length === 0) return null;

  return (
    <section className="shelf">
      <SectionHeading eyebrow="You may also like" title="Related" outline="pieces" />
      <ProductGrid products={data} />
    </section>
  );
}