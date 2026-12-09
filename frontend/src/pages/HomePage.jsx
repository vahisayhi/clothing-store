import CategoryTiles from '../components/home/CategoryTiles.jsx';
import EditorialBand from '../components/home/EditorialBand.jsx';
import HomeHero from '../components/home/HomeHero.jsx';
import ProductShelf from '../components/home/ProductShelf.jsx';
import useAsync from '../hooks/useAsync.js';
import usePageTitle from '../hooks/usePageTitle.js';
import { getCategories } from '../services/catalog.service.js';
import { getProducts } from '../services/product.service.js';

export default function HomePage() {
  usePageTitle('');
  const categories = useAsync((signal) => getCategories(signal), []);
  const featured = useAsync((signal) => getProducts({ featured: true, limit: 4, sort: 'newest' }, signal), []);
  const arrivals = useAsync((signal) => getProducts({ limit: 4, sort: 'newest' }, signal), []);

  const featuredItems = featured.data?.data ?? [];
  const heroProducts = featuredItems.length > 0 ? featuredItems : arrivals.data?.data ?? [];

  return (
    <>
      <HomeHero categories={categories.data} products={heroProducts} />
      <CategoryTiles state={categories} />
      <ProductShelf eyebrow="Selected" title="Featured" outline="pieces" state={featured} />
      <EditorialBand />
      <ProductShelf eyebrow="Just in" title="New" outline="arrivals" state={arrivals} linkLabel="Shop everything" />
    </>
  );
}