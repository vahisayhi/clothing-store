import { z } from 'zod';

export const MAX_ITEM_QUANTITY = 99; // per cart row
export const MAX_BULK_ITEMS = 50; // an outfit has a handful of items; this only stops abuse
const INT_MAX = 2147483647; // PostgreSQL INTEGER limit

// Accepts a JSON number or a string of digits ("12"). Anything else (true, [], null...) is rejected.
const digitsToNumber = (value) =>
  typeof value === 'string' && /^\d{1,10}$/.test(value.trim()) ? Number(value.trim()) : value;

const idField = (label) =>
  z.preprocess(
    digitsToNumber,
    z
      .number({ required_error: `${label} is required.`, invalid_type_error: `${label} must be a whole number.` })
      .int(`${label} must be a whole number.`)
      .positive(`${label} must be a positive number.`)
      .max(INT_MAX, `${label} is too large.`),
  );

const quantityField = z.preprocess(
  digitsToNumber,
  z
    .number({ required_error: 'Quantity is required.', invalid_type_error: 'Quantity must be a whole number.' })
    .int('Quantity must be a whole number.')
    .min(1, 'Quantity must be at least 1.')
    .max(MAX_ITEM_QUANTITY, `Quantity cannot be more than ${MAX_ITEM_QUANTITY}.`),
);

// No userId / cartId fields on purpose: Zod drops unknown keys, so clients cannot choose a cart.
const cartLineSchema = z.object({
  variantId: idField('variantId'),
  quantity: quantityField,
});

export const addItemSchema = cartLineSchema;

export const bulkAddSchema = z.object({
  items: z
    .array(cartLineSchema, { required_error: 'items is required.', invalid_type_error: 'items must be a list.' })
    .min(1, 'Add at least one item.')
    .max(MAX_BULK_ITEMS, `You can add at most ${MAX_BULK_ITEMS} items at once.`),
});

export const updateQuantitySchema = z.object({ quantity: quantityField });

export const cartItemIdParamSchema = z.object({
  id: z
    .string()
    .regex(/^\d{1,10}$/, 'Cart item id must be a positive whole number.')
    .transform(Number)
    .pipe(
      z
        .number()
        .int()
        .positive('Cart item id must be a positive whole number.')
        .max(INT_MAX, 'Cart item id is too large.'),
    ),
});