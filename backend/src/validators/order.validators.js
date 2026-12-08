import { z } from 'zod';

const INT_MAX = 2147483647;

// "" or whitespace (or null) from a form means "not provided"
const emptyToUndefined = (value) =>
  value === null || (typeof value === 'string' && value.trim() === '') ? undefined : value;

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

// Only these fields are read from the client. Zod drops everything else, so a client cannot
// send userId, cartId, status, unit prices, subtotal, shippingFee or totalAmount.
export const checkoutSchema = z.object({
  receiverName: z
    .string({ required_error: 'Receiver name is required.', invalid_type_error: 'Receiver name must be text.' })
    .trim()
    .min(2, 'Receiver name must be at least 2 characters.')
    .max(100, 'Receiver name must be at most 100 characters.'),
  // Vietnamese numbers: 0912345678 or +84912345678
  receiverPhone: z
    .string({ required_error: 'Receiver phone is required.', invalid_type_error: 'Receiver phone must be text.' })
    .trim()
    .regex(/^(?:\+84|0)\d{9}$/, 'Enter a valid phone number, for example 0912345678.'),
  shippingAddress: z
    .string({ required_error: 'Shipping address is required.', invalid_type_error: 'Shipping address must be text.' })
    .trim()
    .min(5, 'Shipping address must be at least 5 characters.')
    .max(300, 'Shipping address must be at most 300 characters.'),
  paymentMethod: z.enum(['COD'], { errorMap: () => ({ message: 'Payment method must be COD (cash on delivery).' }) }).default('COD'),
  note: z.preprocess(
    emptyToUndefined,
    z.string({ invalid_type_error: 'Note must be text.' }).trim().max(500, 'Note must be at most 500 characters.').optional(),
  ),
});

export const listOrdersQuerySchema = z.object({
  page: intParam('page', { min: 1, max: 100000, fallback: 1 }),
  limit: intParam('limit', { min: 1, max: 50, fallback: 10 }),
});

export const orderIdParamSchema = z.object({
  id: z
    .string()
    .regex(/^\d{1,10}$/, 'Order id must be a positive whole number.')
    .transform(Number)
    .pipe(z.number().int().positive('Order id must be a positive whole number.').max(INT_MAX, 'Order id is too large.')),
});

export const cancelOrderSchema = z.object({
  reason: z.preprocess(
    emptyToUndefined,
    z.string({ invalid_type_error: 'Reason must be text.' }).trim().max(200, 'Reason must be at most 200 characters.').optional(),
  ),
});