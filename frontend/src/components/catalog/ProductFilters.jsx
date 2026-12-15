import { useState } from 'react';
import Button from '../ui/Button.jsx';
import FilterOptionList from './FilterOptionList.jsx';
import PriceFilter from './PriceFilter.jsx';
import SearchForm from './SearchForm.jsx';

const toOptions = (list, selected) =>
  (list ?? [])
    .filter((item) => item.productCount > 0 || item.slug === selected)
    .map((item) => ({ value: item.slug, label: item.name, count: item.productCount }));

export default function ProductFilters({ filters, update, onClear, activeCount, categories, styles, hideCategory }) {
  const [open, setOpen] = useState(false);
  const categoryOptions = toOptions(categories, filters.category);
  const styleOptions = toOptions(styles, filters.style);

  return (
    <aside className="filters" aria-label="Filters">
      <button type="button" className="filters__toggle" aria-expanded={open} aria-controls="filters-panel" onClick={() => setOpen((value) => !value)}>
        <span>Filters{activeCount > 0 ? ` (${activeCount})` : ''}</span>
        <span className="filters__chevron" aria-hidden="true" />
      </button>
      <div id="filters-panel" className={`filters__panel${open ? ' is-open' : ''}`}>
        <SearchForm value={filters.search ?? ''} onSubmit={(search) => update({ search: search || undefined })} />
        {!hideCategory && categoryOptions.length > 0 && (
          <FilterOptionList label="Category" options={categoryOptions} value={filters.category} onChange={(category) => update({ category })} />
        )}
        {styleOptions.length > 0 && (
          <FilterOptionList label="Style" options={styleOptions} value={filters.style} onChange={(style) => update({ style })} />
        )}
        <PriceFilter min={filters.minPrice} max={filters.maxPrice} onApply={update} />
        {activeCount > 0 && <Button variant="link" onClick={onClear}>Clear all filters</Button>}
      </div>
    </aside>
  );
}