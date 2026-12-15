import ProductGrid from '../catalog/ProductGrid.jsx';
import { ButtonLink } from '../ui/Button.jsx';
import ErrorState from '../ui/ErrorState.jsx';
import LoadingState from '../ui/LoadingState.jsx';
import SectionHeading from '../ui/SectionHeading.jsx';

export default function ProductShelf({ eyebrow, title, outline, state, linkTo = '/products', linkLabel = 'View all' }) {
  const { data, error, loading, reload } = state;
  const items = data?.data ?? [];

  if (!loading && !error && items.length === 0) return null;

  return (
    <section className="container shelf">
      <div className="shelf__head">
        <SectionHeading eyebrow={eyebrow} title={title} outline={outline} />
        <ButtonLink to={linkTo} variant="link">{linkLabel}</ButtonLink>
      </div>
      {error && <ErrorState title="We could not load these products" message={error.message} onRetry={reload} />}
      {loading && !data && <LoadingState label="Loading products…" />}
      {items.length > 0 && <ProductGrid products={items} />}
    </section>
  );
}