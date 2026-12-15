import { z } from 'zod';
import { ORDER_STATUSES } from '../utils/orderStatus.js';
import { AT_LEAST_ONE, atLeastOne, boolField, emptyToUndefined, oneOf, queryBool, queryInt, queryText } from './adminCommon.js';

const USER_ROLES = ['CUSTOMER', 'ADMIN'];

export const listAdminOrdersQuerySchema = z.object({
  page: queryInt('page', { min: 1, max: 100000, fallback: 1 }),
  limit: queryInt('limit', { min: 1, max: 50, fallback: 10 }),
  status: z.preprocess(emptyToUndefined, oneOf('status', ORDER_STATUSES).optional()),
  search: queryText('search', 100),
});

export const updateOrderStatusSchema = z.object({
  status: oneOf('status', ORDER_STATUSES),
  note: z.preprocess(
    emptyToUndefined,
    z.string({ invalid_type_error: 'Note must be text.' }).trim().max(200, 'Note must be at most 200 characters.').optional(),
  ),
});

export const listAdminUsersQuerySchema = z.object({
  page: queryInt('page', { min: 1, max: 100000, fallback: 1 }),
  limit: queryInt('limit', { min: 1, max: 50, fallback: 10 }),
  search: queryText('search', 100),
  role: z.preprocess(emptyToUndefined, oneOf('role', USER_ROLES).optional()),
  isActive: queryBool('isActive'),
});

// Only role and isActive can be changed. Email, password, name... are stripped by Zod.
export const updateUserSchema = z
  .object({
    role: oneOf('role', USER_ROLES).optional(),
    isActive: boolField('isActive').optional(),
  })
  .refine(atLeastOne, { message: AT_LEAST_ONE });