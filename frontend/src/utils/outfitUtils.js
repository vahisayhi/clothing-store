import { MAX_BUDGET } from './outfitLabels.js';

const stripSpaces = (text) => text.replace(/\s+/g, '');

export function validateBudget(text) {
  const value = stripSpaces(text);
  if (!value) return 'Budget is required.';
  if (!/^\d+$/.test(value)) return 'Enter a whole number of ₫, for example 2000000.';
  const number = Number(value);
  if (number < 1) return 'Budget must be at least 1 ₫.';
  if (number > MAX_BUDGET) return `Budget cannot be more than ${MAX_BUDGET.toLocaleString('en-US')} ₫.`;
  return '';
}

export const budgetValue = (text) => Number(stripSpaces(text));

export function buildCriteria(form) {
  const criteria = { budget: budgetValue(form.budget), need: form.need };
  if (form.styleId) criteria.styleId = Number(form.styleId);
  for (const key of ['occasion', 'season', 'audience']) if (form[key]) criteria[key] = form[key];
  if (form.need === 'OUTFIT' && form.extras.length > 0) criteria.extras = form.extras;
  return criteria;
}

export function filtersOf(criteria) {
  const filters = {};
  for (const key of ['styleId', 'occasion', 'season', 'audience']) if (criteria[key] !== undefined) filters[key] = criteria[key];
  return filters;
}

export const resultItems = (data) => (data.need === 'OUTFIT' ? data.outfits : data.products);

export function collectProductIds(data) {
  if (data.need === 'OUTFIT') return data.outfits.flatMap((outfit) => outfit.items.map((item) => item.product.id));
  return data.products.map((entry) => entry.product.id);
}

export const outfitKey = (outfit) => outfit.items.map((item) => item.variant.id).join('-');

export const toLines = (outfit) => outfit.items.map((item) => ({ variantId: item.variant.id, name: item.product.name }));