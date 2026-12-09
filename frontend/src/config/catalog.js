export const PAGE_SIZE = 12;
export const DEFAULT_SORT = 'newest';
export const MAX_PRICE = 9999999999;
export const LOW_STOCK_THRESHOLD = 5;
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'name_asc', label: 'Name: A to Z' },
];