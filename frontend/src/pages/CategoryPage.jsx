import { useParams } from 'react-router-dom';
import CatalogView from '../components/catalog/CatalogView.jsx';
import Breadcrumbs from '../components/ui/Breadcrumbs.jsx';
import { ButtonLink } from '../components/ui/Button.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import LoadingState from '../components/ui/LoadingState.jsx';
import StatusPage from '../components/ui/StatusPage.jsx';
import useAsync from '../hooks/useAsync.js';
import usePageTitle from '../hooks/usePageTitle.js';
import { getCategory } from '../services/catalog.service.js';
import { isNotFound } from '../utils/errors.js';

export default function CategoryPage() {
  const { slug } = useParams();
  const { data: category, error, reload } = useAsync((signal) => getCategory(slug, signal), [slug]);
  usePageTitle(category?.name ?? 'Category');

  if (error && isNotFound(error)) {
    return (
      <StatusPage code="404" title="Category not found" message="This category does not exist or is no longer available.">
        <ButtonLink to="/products">Browse the shop</ButtonLink>
      </StatusPage>
    );
  }
  if (error) return <ErrorState fullPage title="We could not load this category" message={error.message} onRetry={reload} />;
  if (!category || category.slug !== slug.toLowerCase()) return <LoadingState fullPage label="Loading category…" />;

  return (
    <section className="container page-section">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Shop', to: '/products' }, { label: category.name }]} />
      <header className="collection-head">
        <p className="eyebrow">Collection</p>
        <h1 className="collection-head__title">{category.name}</h1>
        {category.description && <p className="collection-head__text">{category.description}</p>}
      </header>
      <CatalogView key={category.slug} fixedCategory={category.slug} />
    </section>
  );
}