import { useParams } from 'react-router-dom';
import ProductGallery from '../components/product/ProductGallery.jsx';
import ProductInfo from '../components/product/ProductInfo.jsx';
import RelatedProducts from '../components/product/RelatedProducts.jsx';
import Breadcrumbs from '../components/ui/Breadcrumbs.jsx';
import { ButtonLink } from '../components/ui/Button.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import LoadingState from '../components/ui/LoadingState.jsx';
import StatusPage from '../components/ui/StatusPage.jsx';
import useAsync from '../hooks/useAsync.js';
import usePageTitle from '../hooks/usePageTitle.js';
import { getProduct } from '../services/product.service.js';
import { isNotFound } from '../utils/errors.js';

export default function ProductDetailPage() {
  const { slug } = useParams();
  const { data: product, error, reload } = useAsync((signal) => getProduct(slug, signal), [slug]);
  usePageTitle(product?.name ?? 'Product');

  if (error && isNotFound(error)) {
    return (
      <StatusPage code="404" title="Product not found" message="This product does not exist or is no longer available.">
        <ButtonLink to="/products">Browse the shop</ButtonLink>
      </StatusPage>
    );
  }
  if (error) return <ErrorState fullPage title="We could not load this product" message={error.message} onRetry={reload} />;
  if (!product || product.slug !== slug.toLowerCase()) return <LoadingState fullPage label="Loading product…" />;

  return (
    <section className="container page-section">
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: 'Shop', to: '/products' },
          { label: product.category.name, to: `/category/${product.category.slug}` },
          { label: product.name },
        ]}
      />
      <div className="pdp">
        <ProductGallery key={`gallery-${product.id}`} images={product.images} name={product.name} />
        <ProductInfo key={`info-${product.id}`} product={product} />
      </div>
      <RelatedProducts slug={product.slug} />
    </section>
  );
}