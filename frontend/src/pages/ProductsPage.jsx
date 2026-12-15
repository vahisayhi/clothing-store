import CatalogView from '../components/catalog/CatalogView.jsx';
import Breadcrumbs from '../components/ui/Breadcrumbs.jsx';
import SectionHeading from '../components/ui/SectionHeading.jsx';
import usePageTitle from '../hooks/usePageTitle.js';

export default function ProductsPage() {
  usePageTitle('Shop');
  return (
    <section className="container page-section">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Shop' }]} />
      <SectionHeading as="h1" eyebrow="Aicolate" title="The" outline="collection" />
      <CatalogView />
    </section>
  );
}