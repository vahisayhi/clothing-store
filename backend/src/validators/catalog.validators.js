import { z } from 'zod';

// "" or whitespace from a query string means "not provided"
const emptyToUndefined = (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value);

const intParam = (label, { min, max, fallback }) =>
  z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ invalid_type_error: `${label} must be a number.` })
      .int(`${label} must be a whole number.`)
      .min(min, `${label} must be at least ${min}.`)
      .max(max, `${label} must be at most ${max}.`)
      .default(fallback),
  );

const priceParam = (label) =>
  z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ invalid_type_error: `${label} must be a number.` })
      .finite(`${label} must be a number.`)
      .min(0, `${label} cannot be negative.`)
      .max(9_999_999_999, `${label} is too large.`)
      .optional(),
  );

const textParam = (label, max) =>
  z.preprocess(
    emptyToUndefined,
    z
      .string({ invalid_type_error: `${label} must be a single text value.` })
      .trim()
      .min(1)
      .max(max, `${label} must be at most ${max} characters.`)
      .optional(),
  );

// Slugs look like "smart-casual" or "t-shirts". Lowercased so URLs are case-insensitive.
const slugSchema = (label) =>
  z
    .string({ invalid_type_error: `${label} must be text.` })
    .trim()
    .toLowerCase()
    .min(1, `${label} is required.`)
    .max(120, `${label} is too long.`)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, `${label} is not a valid slug.`);

const slugParam = (label) => z.preprocess(emptyToUndefined, slugSchema(label).optional());

const booleanParam = (label) =>
  z.preprocess(
    emptyToUndefined,
    z
      .enum(['true', 'false'], { errorMap: () => ({ message: `${label} must be true or false.` }) })
      .transform((value) => value === 'true')
      .optional(),
  );

// Whitelist: clients can never pass a field name or raw sort expression
export const SORT_VALUES = ['newest', 'price_asc', 'price_desc', 'name_asc'];

export const listProductsQuerySchema = z
  .object({
    page: intParam('page', { min: 1, max: 100000, fallback: 1 }),
    limit: intParam('limit', { min: 1, max: 48, fallback: 12 }),
    search: textParam('search', 100),
    category: slugParam('category'),
    style: slugParam('style'),
    minPrice: priceParam('minPrice'),
    maxPrice: priceParam('maxPrice'),
    sort: z.preprocess(
      emptyToUndefined,
      z
        .enum(SORT_VALUES, { errorMap: () => ({ message: `sort must be one of: ${SORT_VALUES.join(', ')}.` }) })
        .default('newest'),
    ),
    size: textParam('size', 20),
    color: textParam('color', 40),
    featured: booleanParam('featured'),
  })
  .refine((q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice, {
    message: 'minPrice cannot be greater than maxPrice.',
    path: ['maxPrice'],
  });

export const relatedQuerySchema = z.object({
  limit: intParam('limit', { min: 1, max: 8, fallback: 4 }),
});

// Used by /products/:slug, /products/:slug/related and /categories/:slug
export const slugParamSchema = z.object({ slug: slugSchema('slug') });