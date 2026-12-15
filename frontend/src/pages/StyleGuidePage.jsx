// DEVELOPMENT ONLY (/design-system). Shows every design token and shared component.
// The product cards use REAL data from GET /api/products, so this page also proves the API connection.
import { useState } from 'react';
import Button from '../components/ui/Button.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ErrorState from '../components/ui/ErrorState.jsx';
import LoadingState from '../components/ui/LoadingState.jsx';
import SectionHeading from '../components/ui/SectionHeading.jsx';
import TextField from '../components/ui/TextField.jsx';
import ProductCard from '../components/product/ProductCard.jsx';
import useAsync from '../hooks/useAsync.js';
import usePageTitle from '../hooks/usePageTitle.js';
import { getProducts } from '../services/product.service.js';

const SWATCHES = [
  ['Ivory', '--color-ivory'], ['Cream', '--color-cream'], ['Beige', '--color-beige'],
  ['Sand', '--color-sand'], ['Espresso', '--color-espresso'], ['Ink', '--color-ink'],
];

export default function StyleGuidePage() {
  usePageTitle('Design system');
  const products = useAsync((signal) => getProducts({ limit: 4 }, signal), []);
  const [text, setText] = useState('');

  return (
    <div className="container guide">
      <SectionHeading as="h1" eyebrow="Development only" title="Design" outline="system" />

      <section className="guide__section">
        <h2>Colour</h2>
        <div className="guide__swatches">
          {SWATCHES.map(([label, variable]) => (
            <figure key={variable}>
              <div className="guide__swatch" style={{ background: `var(${variable})` }} />
              <figcaption className="eyebrow">{label}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="guide__section">
        <h2>Typography</h2>
        <p className="display">New <span className="text-outline">season</span></p>
        <h1>Heading one, Playfair Display</h1>
        <h2>Heading two</h2>
        <h3>Heading three</h3>
        <p className="eyebrow">Eyebrow label, DM Sans uppercase</p>
        <p>Body text in DM Sans. Considered clothing, shoes and accessories, with generous whitespace and a calm hierarchy.</p>
      </section>

      <section className="guide__section">
        <h2>Buttons</h2>
        <div className="guide__row">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="link">Link style</Button>
          <Button size="sm">Small</Button>
          <Button disabled>Disabled</Button>
          <Button loading>Loading</Button>
        </div>
      </section>

      <section className="guide__section guide__narrow">
        <h2>Form controls</h2>
        <TextField label="Default" value={text} onChange={(e) => setText(e.target.value)} hint="A hint below the field" />
        <TextField label="With error" defaultValue="wrong value" error="This is an error message." />
      </section>

      <section className="guide__section">
        <h2>States</h2>
        <div className="guide__states">
          <LoadingState label="Loading products…" />
          <ErrorState title="Could not load" message="Please check your connection." onRetry={() => {}} />
          <EmptyState title="Nothing here yet" message="Try adjusting your filters." />
        </div>
      </section>

      <section className="guide__section">
        <h2>Product cards (live data)</h2>
        {products.loading && <LoadingState label="Loading products…" />}
        {products.error && <ErrorState message={products.error.message} onRetry={products.reload} />}
        {products.data && products.data.data.length === 0 && <EmptyState title="No products" message="Run npm run db:seed in the backend." />}
        {products.data && products.data.data.length > 0 && (
          <div className="guide__products">
            {products.data.data.map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
        )}
      </section>
    </div>
  );
}