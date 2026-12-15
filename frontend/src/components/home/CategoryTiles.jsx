import { Link } from 'react-router-dom';
import ErrorState from '../ui/ErrorState.jsx';
import LoadingState from '../ui/LoadingState.jsx';
import SectionHeading from '../ui/SectionHeading.jsx';

const TILE_COUNT = 6;

export default function CategoryTiles({ state }) {
  const { data, error, loading, reload } = state;
  const tiles = (data ?? [])
    .filter((category) => category.productCount > 0)
    .sort((a, b) => b.productCount - a.productCount || a.name.localeCompare(b.name))
    .slice(0, TILE_COUNT);

  if (!loading && !error && tiles.length === 0) return null;

  return (
    <section className="container shelf">
      <SectionHeading eyebrow="Browse" title="Shop by" outline="category" />
      {error && <ErrorState title="We could not load the categories" message={error.message} onRetry={reload} />}
      {loading && !data && <LoadingState label="Loading categories…" />}
      {tiles.length > 0 && (
        <ul className="category-grid">
          {tiles.map((category) => (
            <li key={category.id}>
              <Link to={`/category/${category.slug}`} className="category-tile">
                <div className="category-tile__media">
                  {category.imageUrl ? <img src={category.imageUrl} alt="" width="600" height="800" loading="lazy" /> : <span aria-hidden="true">{category.name.charAt(0)}</span>}
                </div>
                <div className="category-tile__label">
                  <h3>{category.name}</h3>
                  <span className="eyebrow">{category.productCount} {category.productCount === 1 ? 'piece' : 'pieces'}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}