import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import SearchForm from '../catalog/SearchForm.jsx';
import { ButtonLink } from '../ui/Button.jsx';

export default function HomeHero({ categories, products }) {
  const navigate = useNavigate();

  const topCategory = useMemo(
    () =>
      (categories ?? [])
        .filter((category) => category.productCount > 0)
        .sort((a, b) => b.productCount - a.productCount || a.name.localeCompare(b.name))[0],
    [categories],
  );
  const visuals = products.filter((product) => product.image).slice(0, 2);

  const search = (text) => navigate(text ? `/products?search=${encodeURIComponent(text)}` : '/products');

  return (
    <section className="hero">
      <div className="container hero__inner">
        <div className="hero__copy">
          <p className="eyebrow">Considered wardrobe essentials</p>
          <h1 className="hero__title">
            Dress with <span className="text-outline">intention</span>
          </h1>
          <p className="hero__text">
            Clothing, shoes and accessories in a calm, restrained palette. Browse the collection, or let the Style Assistant build an outfit around your budget.
          </p>
          <div className="hero__actions">
            <ButtonLink to="/products">Shop the collection</ButtonLink>
            {topCategory && <ButtonLink to={`/category/${topCategory.slug}`} variant="secondary">Shop {topCategory.name}</ButtonLink>}
          </div>
          <SearchForm className="hero__search" placeholder="Search for a piece" onSubmit={search} />
        </div>

        <div className="hero__visuals">
          {visuals.length > 0 ? (
            visuals.map((product, index) => (
              <Link key={product.id} to={`/products/${product.slug}`} className={`hero__figure hero__figure--${index + 1}`}>
                <img src={product.image.url} alt={product.image.altText || product.name} width="600" height="800" />
                <span className="hero__caption">{product.name}</span>
              </Link>
            ))
          ) : (
            <div className="hero__fallback" aria-hidden="true">
              <span className="display text-outline">Aicolate</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}