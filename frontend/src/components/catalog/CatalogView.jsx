import { useEffect, useRef } from 'react';
import { SORT_OPTIONS } from '../../config/catalog.js';
import useAsync from '../../hooks/useAsync.js';
import useProductFilters from '../../hooks/useProductFilters.js';
import { getCategories, getStyles } from '../../services/catalog.service.js';
import { getProducts } from '../../services/product.service.js';
import { formatPrice } from '../../utils/format.js';
import Button from '../ui/Button.jsx';
import EmptyState from '../ui/EmptyState.jsx';
import ErrorState from '../ui/ErrorState.jsx';
import LoadingState from '../ui/LoadingState.jsx';
import ActiveFilters from './ActiveFilters.jsx';
import Pagination from './Pagination.jsx';
import ProductFilters from './ProductFilters.jsx';
import ProductGrid, { ProductGridSkeleton } from './ProductGrid.jsx';

function priceLabel(min, max) {
  if (min !== undefined && max !== undefined) return `${formatPrice(min)} – ${formatPrice(max)}`;
  return min !== undefined ? `From ${formatPrice(min)}` : `Up to ${formatPrice(max)}`;
}

export default function CatalogView({ fixedCategory }) {
  const { filters, apiParams, queryKey, update, clear, activeCount } = useProductFilters({ fixedCategory });
  const products = useAsync((signal) => getProducts(apiParams, signal), [queryKey]);
  const categories = useAsync((signal) => (fixedCategory ? Promise.resolve([]) : getCategories(signal)), [fixedCategory]);
  const styles = useAsync((signal) => getStyles(signal), []);

  const meta = products.data?.meta;
  const items = products.data?.data ?? [];
  const topRef = useRef(null);
  const previousPage = useRef(filters.page);

  useEffect(() => {
    if (meta && meta.totalItems > 0 && filters.page > meta.totalPages) update({ page: meta.totalPages }, { replace: true });
  }, [meta, filters.page, update]);

  useEffect(() => {
    if (previousPage.current !== filters.page) {
      previousPage.current = filters.page;
      topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [filters.page]);

  const chips = [];
  if (filters.search) chips.push({ key: 'search', label: `“${filters.search}”`, onRemove: () => update({ search: undefined }) });
  if (!fixedCategory && filters.category) {
    const name = categories.data?.find((item) => item.slug === filters.category)?.name ?? filters.category;
    chips.push({ key: 'category', label: name, onRemove: () => update({ category: undefined }) });
  }
  if (filters.style) {
    const name = styles.data?.find((item) => item.slug === filters.style)?.name ?? filters.style;
    chips.push({ key: 'style', label: name, onRemove: () => update({ style: undefined }) });
  }
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    chips.push({
      key: 'price',
      label: priceLabel(filters.minPrice, filters.maxPrice),
      onRemove: () => update({ minPrice: undefined, maxPrice: undefined }),
    });
  }

  let body;
  if (products.error) {
    body = <ErrorState title="We could not load the products" message={products.error.message} onRetry={products.reload} />;
  } else if (!products.data) {
    body = <ProductGridSkeleton />;
  } else if (meta.totalItems === 0) {
    body = (
      <EmptyState
        title={activeCount > 0 ? 'No products found' : 'Nothing here yet'}
        message={activeCount > 0 ? 'Try a different search or clear some filters.' : 'This collection has no products at the moment.'}
        action={activeCount > 0 ? <Button variant="secondary" onClick={clear}>Clear filters</Button> : null}
      />
    );
  } else if (items.length === 0) {
    body = <LoadingState label="Loading…" />;
  } else {
    body = <ProductGrid products={items} busy={products.loading} />;
  }

  const countText = meta ? `${meta.totalItems} ${meta.totalItems === 1 ? 'product' : 'products'}` : products.error ? '' : 'Loading products…';

  return (
    <div className="catalog">
      <ProductFilters
        filters={filters}
        update={update}
        onClear={clear}
        activeCount={activeCount}
        categories={categories.data}
        styles={styles.data}
        hideCategory={Boolean(fixedCategory)}
      />
      <div className="catalog__results">
        <div className="catalog__toolbar" ref={topRef}>
          <p className="catalog__count" aria-live="polite">{countText}</p>
          <label className="catalog__sort">
            <span className="eyebrow">Sort by</span>
            <select className="input select" value={filters.sort} onChange={(event) => update({ sort: event.target.value })}>
              {SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
        </div>
        <ActiveFilters chips={chips} />
        {body}
        {meta && meta.totalPages > 1 && items.length > 0 && (
          <Pagination page={meta.page} totalPages={meta.totalPages} onChange={(page) => update({ page })} />
        )}
      </div>
    </div>
  );
}