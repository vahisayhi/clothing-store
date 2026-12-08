import { z } from 'zod';
import {
  AUDIENCES,
  EXTRA_SLOTS,
  MAX_OUTFIT_ITEMS,
  MIN_OUTFIT_ITEMS,
  OCCASIONS,
  OUTFIT_SLOTS,
  SEASONS,
} from '../utils/outfitRules.js';

const INT_MAX = 2147483647;
export const MAX_BUDGET = 100_000_000; // VND
export const MAX_EXCLUDED = 200;

// A JSON number, or a string of digits ("12"). Anything else is rejected.
const digitsToNumber = (value) =>
  typeof value === 'string' && /^\d{1,12}$/.test(value.trim()) ? Number(value.trim()) : value;
// "" / whitespace / null from a form means "not provided"
const emptyToUndefined = (value) =>
  value === null || (typeof value === 'string' && value.trim() === '') ? undefined : value;

const idField = (label) =>
  z.preprocess(
    digitsToNumber,
    z
      .number({ required_error: `${label} is required.`, invalid_type_error: `${label} must be a whole number.` })
      .int(`${label} must be a whole number.`)
      .positive(`${label} must be a positive number.`)
      .max(INT_MAX, `${label} is too large.`),
  );

const budgetField = z.preprocess(
  digitsToNumber,
  z
    .number({ required_error: 'Budget is required.', invalid_type_error: 'Budget must be a whole number of VND.' })
    .int('Budget must be a whole number of VND.')
    .min(1, 'Budget must be at least 1 VND.')
    .max(MAX_BUDGET, `Budget cannot be more than ${MAX_BUDGET.toLocaleString('en-US')} VND.`),
);

const enumMessage = (label, values) => (issue, ctx) => ({
  message: ctx.data === undefined ? `${label} is required.` : `${label} must be one of: ${values.join(', ')}.`,
});
const optionalEnum = (label, values) =>
  z.preprocess(emptyToUndefined, z.enum(values, { errorMap: enumMessage(label, values) }).optional());

const intField = (label, { min, max, fallback }) =>
  z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ invalid_type_error: `${label} must be a number.` })
      .int(`${label} must be a whole number.`)
      .min(min, `${label} must be at least ${min}.`)
      .max(max, `${label} must be at most ${max}.`)
      .default(fallback),
  );

const excludeField = z
  .array(idField('excludeProductIds'), { invalid_type_error: 'excludeProductIds must be a list.' })
  .max(MAX_EXCLUDED, `excludeProductIds can have at most ${MAX_EXCLUDED} entries.`)
  .default([]);

// One outfit piece. Only ids are accepted: slot, price and stock always come from the database.
const outfitLine = z.object({ productId: idField('productId'), variantId: idField('variantId') });
const itemsField = z
  .array(outfitLine, { required_error: 'items is required.', invalid_type_error: 'items must be a list.' })
  .min(MIN_OUTFIT_ITEMS, `An outfit needs at least ${MIN_OUTFIT_ITEMS} items.`)
  .max(MAX_OUTFIT_ITEMS, `An outfit can have at most ${MAX_OUTFIT_ITEMS} items.`);

const NEEDS = ['OUTFIT', ...OUTFIT_SLOTS];

// Unknown keys (userId, price, total...) are stripped by Zod, like in the other modules.
export const recommendSchema = z.object({
  budget: budgetField,
  need: z.preprocess(emptyToUndefined, z.enum(NEEDS, { errorMap: enumMessage('need', NEEDS) }).default('OUTFIT')),
  styleId: z.preprocess(emptyToUndefined, idField('styleId').optional()),
  occasion: optionalEnum('occasion', OCCASIONS),
  season: optionalEnum('season', SEASONS),
  audience: optionalEnum('audience', AUDIENCES),
  extras: z
    .array(z.enum(EXTRA_SLOTS, { errorMap: enumMessage('extras', EXTRA_SLOTS) }), { invalid_type_error: 'extras must be a list.' })
    .max(EXTRA_SLOTS.length)
    .default([]),
  excludeProductIds: excludeField,
  limit: intField('limit', { min: 1, max: 12, fallback: 5 }),
});

export const replaceSchema = z.object({
  budget: budgetField,
  items: itemsField,
  slotToReplace: z.enum(OUTFIT_SLOTS, { errorMap: enumMessage('slotToReplace', OUTFIT_SLOTS) }),
  styleId: z.preprocess(emptyToUndefined, idField('styleId').optional()),
  occasion: optionalEnum('occasion', OCCASIONS),
  season: optionalEnum('season', SEASONS),
  audience: optionalEnum('audience', AUDIENCES),
  excludeProductIds: excludeField,
  limit: intField('limit', { min: 1, max: 12, fallback: 5 }),
});

export const createSavedOutfitSchema = z.object({
  name: z
    .string({ required_error: 'Name is required.', invalid_type_error: 'Name must be text.' })
    .trim()
    .min(1, 'Name is required.')
    .max(100, 'Name must be at most 100 characters.'),
  budget: budgetField,
  styleId: z.preprocess(emptyToUndefined, idField('styleId').optional()),
  occasion: optionalEnum('occasion', OCCASIONS),
  items: itemsField,
});

export const listSavedOutfitsQuerySchema = z.object({
  page: intField('page', { min: 1, max: 100000, fallback: 1 }),
  limit: intField('limit', { min: 1, max: 50, fallback: 10 }),
});

export const savedOutfitIdParamSchema = z.object({
  id: z
    .string()
    .regex(/^\d{1,10}$/, 'Saved outfit id must be a positive whole number.')
    .transform(Number)
    .pipe(z.number().int().positive('Saved outfit id must be a positive whole number.').max(INT_MAX, 'Saved outfit id is too large.')),
});