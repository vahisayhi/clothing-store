import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DEFAULT_SORT, MAX_PRICE, PAGE_SIZE, SLUG_PATTERN, SORT_OPTIONS } from '../config/catalog.js';

const SORT_VALUES = SORT_OPTIONS.map((option) => option.value);

const readInt = (value, max) => {
  if (!value || !/^\d{1,10}$/.test(value)) return undefined;
  const number = Number(value);
  return number <= max ? number : undefined;
};

const readSlug = (value) => {
  const slug = value?.trim().toLowerCase();
  return slug && slug.length <= 120 && SLUG_PATTERN.test(slug) ? slug : undefined;
};

export function parseFilters(params) {
  const page = readInt(params.get('page'), 100000);
  const minPrice = readInt(params.get('minPrice'), MAX_PRICE);
  let maxPrice = readInt(params.get('maxPrice'), MAX_PRICE);
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) maxPrice = undefined;
  const sort = params.get('sort');

  return {
    page: page || 1,
    search: params.get('search')?.trim().slice(0, 100) || undefined,
    category: readSlug(params.get('category')),
    style: readSlug(params.get('style')),
    minPrice,
    maxPrice,
    sort: SORT_VALUES.includes(sort) ? sort : DEFAULT_SORT,
  };
}

function toSearchParams(filters) {
  const next = new URLSearchParams();
  if (filters.search) next.set('search', filters.search);
  if (filters.category) next.set('category', filters.category);
  if (filters.style) next.set('style', filters.style);
  if (filters.minPrice !== undefined) next.set('minPrice', String(filters.minPrice));
  if (filters.maxPrice !== undefined) next.set('maxPrice', String(filters.maxPrice));
  if (filters.sort !== DEFAULT_SORT) next.set('sort', filters.sort);
  if (filters.page > 1) next.set('page', String(filters.page));
  return next;
}

function toApiParams(filters, fixedCategory) {
  const params = { page: filters.page, limit: PAGE_SIZE, sort: filters.sort };
  const category = fixedCategory ?? filters.category;
  if (filters.search) params.search = filters.search;
  if (category) params.category = category;
  if (filters.style) params.style = filters.style;
  if (filters.minPrice !== undefined) params.minPrice = filters.minPrice;
  if (filters.maxPrice !== undefined) params.maxPrice = filters.maxPrice;
  return params;
}

export default function useProductFilters({ fixedCategory } = {}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => parseFilters(searchParams), [searchParams]);
  const apiParams = useMemo(() => toApiParams(filters, fixedCategory), [filters, fixedCategory]);
  const queryKey = JSON.stringify(apiParams);

  const update = useCallback(
    (changes, options) => {
      const merged = { ...filters, ...changes };
      if (!('page' in changes)) merged.page = 1;
      if (fixedCategory) merged.category = undefined;
      setSearchParams(toSearchParams(merged), options);
    },
    [filters, fixedCategory, setSearchParams],
  );

  const clear = useCallback(() => {
    setSearchParams(toSearchParams({ page: 1, sort: filters.sort }));
  }, [filters.sort, setSearchParams]);

  const activeCount = [
    filters.search,
    !fixedCategory && filters.category,
    filters.style,
    filters.minPrice !== undefined || filters.maxPrice !== undefined,
  ].filter(Boolean).length;

  return { filters, apiParams, queryKey, update, clear, activeCount };
}