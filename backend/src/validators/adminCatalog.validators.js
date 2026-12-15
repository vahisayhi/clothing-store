import { z } from 'zod';
import { AUDIENCES, OCCASIONS, OUTFIT_SLOTS, SEASONS } from '../utils/outfitRules.js';
import {
  AT_LEAST_ONE,
  atLeastOne,
  boolField,
  digitsToNumber,
  emptyToNull,
  emptyToUndefined,
  idField,
  intField,
  oneOf,
  queryBool,
  queryId,
  queryInt,
  queryText,
  uniqueIdList,
} from './adminCommon.js';

export const MAX_PRICE = 9_999_999_999; // fits Decimal(12,2)
const MAX_STOCK = 1_000_000;

// ───────────── Field building blocks ─────────────

const textField = (label, { min, max }) =>
  z
    .string({ required_error: `${label} is required.`, invalid_type_error: `${label} must be text.` })
    .trim()
    .min(min, min <= 1 ? `${label} is required.` : `${label} must be at least ${min} characters.`)
    .max(max, `${label} must be at most ${max} characters.`);

const nullableText = (label, max) =>
  z.preprocess(
    emptyToNull,
    z.string({ invalid_type_error: `${label} must be text.` }).trim().max(max, `${label} must be at most ${max} characters.`).nullable().optional(),
  );

const slugText = z
  .string({ invalid_type_error: 'Slug must be text.' })
  .trim()
  .toLowerCase()
  .min(1, 'Slug is required.')
  .max(120, 'Slug is too long.')
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug can only contain lowercase letters, numbers and single dashes.');
const optionalSlug = z.preprocess(emptyToUndefined, slugText.optional());

// http(s) URL, or a site path with ONE leading slash (e.g. /placeholders/x.svg). Rejects javascript:, //host, ftp: ...
const urlText = z
  .string({ required_error: 'URL is required.', invalid_type_error: 'URL must be text.' })
  .trim()
  .min(1, 'URL is required.')
  .max(500, 'URL must be at most 500 characters.')
  .refine(
    (v) => /^https?:\/\/[^\s/$.?#][^\s]*$/i.test(v) || /^\/(?!\/)[^\s]*$/.test(v),
    'URL must start with http://, https:// or a single "/" (a path on this site).',
  );
const nullableUrl = z.preprocess(emptyToNull, urlText.nullable().optional());

const priceNumber = z
  .number({ required_error: 'Price is required.', invalid_type_error: 'Price must be a whole number of VND.' })
  .int('Price must be a whole number of VND.')
  .min(1, 'Price must be at least 1 VND.')
  .max(MAX_PRICE, `Price cannot be more than ${MAX_PRICE.toLocaleString('en-US')} VND.`);
const priceField = z.preprocess(digitsToNumber, priceNumber);
const nullablePrice = z.preprocess((v) => emptyToNull(digitsToNumber(v)), priceNumber.nullable().optional());

const occasionsField = z
  .array(oneOf('occasions', OCCASIONS), { invalid_type_error: 'occasions must be a list.' })
  .max(OCCASIONS.length, 'Too many occasions.')
  .refine((list) => new Set(list).size === list.length, 'occasions must not contain duplicates.');

// ───────────── Products ─────────────

export const listAdminProductsQuerySchema = z.object({
  page: queryInt('page', { min: 1, max: 100000, fallback: 1 }),
  limit: queryInt('limit', { min: 1, max: 50, fallback: 10 }),
  search: queryText('search', 100),
  categoryId: queryId('categoryId'),
  isActive: queryBool('isActive'),
});

// Unknown keys (id, createdAt, userId ...) are stripped by Zod.
export const createProductSchema = z.object({
  name: textField('Name', { min: 2, max: 150 }),
  slug: optionalSlug,
  description: nullableText('Description', 2000),
  basePrice: priceField,
  categoryId: idField('categoryId'),
  season: oneOf('season', SEASONS).default('ALL_SEASON'),
  audience: oneOf('audience', AUDIENCES).default('UNISEX'),
  occasions: occasionsField.default([]),
  isActive: boolField('isActive').default(true),
  isFeatured: boolField('isFeatured').default(false),
  styleIds: uniqueIdList('styleIds', 20).default([]),
});

export const updateProductSchema = z
  .object({
    name: textField('Name', { min: 2, max: 150 }).optional(),
    slug: optionalSlug,
    description: nullableText('Description', 2000),
    basePrice: priceField.optional(),
    categoryId: idField('categoryId').optional(),
    season: oneOf('season', SEASONS).optional(),
    audience: oneOf('audience', AUDIENCES).optional(),
    occasions: occasionsField.optional(),
    isActive: boolField('isActive').optional(),
    isFeatured: boolField('isFeatured').optional(),
  })
  .refine(atLeastOne, { message: AT_LEAST_ONE });

export const setProductStylesSchema = z.object({ styleIds: uniqueIdList('styleIds', 20) });

// ───────────── Variants ─────────────

const skuField = z
  .string({ required_error: 'SKU is required.', invalid_type_error: 'SKU must be text.' })
  .trim()
  .min(1, 'SKU is required.')
  .max(50, 'SKU must be at most 50 characters.')
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, 'SKU can only contain letters, numbers, dot, dash and underscore.');

const colorHexField = z.preprocess(
  emptyToNull,
  z.string({ invalid_type_error: 'Color hex must be text.' }).trim().regex(/^#[0-9A-Fa-f]{6}$/, 'Color hex must look like #A1B2C3.').nullable().optional(),
);

const stockField = intField('stockQuantity', { min: 0, max: MAX_STOCK });

export const createVariantSchema = z.object({
  sku: skuField,
  size: textField('Size', { min: 1, max: 20 }),
  colorName: textField('Color name', { min: 1, max: 40 }),
  colorHex: colorHexField,
  stockQuantity: stockField.default(0),
  priceOverride: nullablePrice,
  isActive: boolField('isActive').default(true),
});

export const updateVariantSchema = z
  .object({
    sku: skuField.optional(),
    size: textField('Size', { min: 1, max: 20 }).optional(),
    colorName: textField('Color name', { min: 1, max: 40 }).optional(),
    colorHex: colorHexField,
    stockQuantity: stockField.optional(),
    priceOverride: nullablePrice,
    isActive: boolField('isActive').optional(),
  })
  .refine(atLeastOne, { message: AT_LEAST_ONE });

// ───────────── Images ─────────────

const altTextField = nullableText('altText', 200);
const sortOrderField = intField('sortOrder', { min: 0, max: 1000 });
const colorField = z.preprocess(
  emptyToNull,
  z.string({ invalid_type_error: 'Color must be text.' }).trim().max(40, 'Color must be at most 40 characters.').nullable().optional(),
);

export const createImageSchema = z.object({
  url: urlText,
  altText: altTextField,
  color: colorField,
  sortOrder: sortOrderField.optional(),
  isPrimary: boolField('isPrimary').optional(),
});

export const updateImageSchema = z
  .object({
    url: urlText.optional(),
    altText: altTextField,
    color: colorField,
    sortOrder: sortOrderField.optional(),
    isPrimary: boolField('isPrimary').optional(),
  })
  .refine(atLeastOne, { message: AT_LEAST_ONE });

// ───────────── Categories and styles ─────────────

export const createCategorySchema = z.object({
  name: textField('Name', { min: 2, max: 60 }),
  slug: optionalSlug,
  description: nullableText('Description', 500),
  imageUrl: nullableUrl,
  outfitSlot: oneOf('outfitSlot', OUTFIT_SLOTS),
});

export const updateCategorySchema = z
  .object({
    name: textField('Name', { min: 2, max: 60 }).optional(),
    slug: optionalSlug,
    description: nullableText('Description', 500),
    imageUrl: nullableUrl,
    outfitSlot: oneOf('outfitSlot', OUTFIT_SLOTS).optional(),
  })
  .refine(atLeastOne, { message: AT_LEAST_ONE });

export const createStyleSchema = z.object({
  name: textField('Name', { min: 2, max: 60 }),
  slug: optionalSlug,
  description: nullableText('Description', 500),
});

export const updateStyleSchema = z
  .object({
    name: textField('Name', { min: 2, max: 60 }).optional(),
    slug: optionalSlug,
    description: nullableText('Description', 500),
  })
  .refine(atLeastOne, { message: AT_LEAST_ONE });