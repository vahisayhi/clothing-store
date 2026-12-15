import { z } from 'zod';
import {
  AT_LEAST_ONE,
  atLeastOne,
  boolField,
  digitsToNumber,
  emptyToUndefined,
  idParam,
  oneOf,
  queryInt,
  queryText,
} from './adminCommon.js';

const ratingField = z.preprocess(
  digitsToNumber,
  z
    .number({ required_error: 'Rating is required.', invalid_type_error: 'Rating must be a whole number from 1 to 5.' })
    .int('Rating must be a whole number from 1 to 5.')
    .min(1, 'Rating must be at least 1.')
    .max(5, 'Rating must be at most 5.'),
);

const commentField = z
  .string({ required_error: 'Comment is required.', invalid_type_error: 'Comment must be text.' })
  .trim()
  .min(1, 'Comment is required.')
  .max(1000, 'Comment must be at most 1000 characters.');

export const createReviewSchema = z.object({ rating: ratingField, comment: commentField });

export const updateReviewSchema = z
  .object({ rating: ratingField.optional(), comment: commentField.optional() })
  .refine(atLeastOne, { message: AT_LEAST_ONE });

export const listReviewsQuerySchema = z.object({
  page: queryInt('page', { min: 1, max: 100000, fallback: 1 }),
  limit: queryInt('limit', { min: 1, max: 50, fallback: 10 }),
  sort: z.preprocess(emptyToUndefined, oneOf('sort', ['newest', 'highest']).default('newest')),
});

export const reviewIdParam = idParam('id', 'Review id');
export const notificationIdParam = idParam('id', 'Notification id');

export const listAdminReviewsQuerySchema = z.object({
  page: queryInt('page', { min: 1, max: 100000, fallback: 1 }),
  limit: queryInt('limit', { min: 1, max: 50, fallback: 10 }),
  search: queryText('search', 100),
  visibility: z.preprocess(emptyToUndefined, oneOf('visibility', ['visible', 'hidden']).optional()),
  rating: z.preprocess(
    emptyToUndefined,
    z.coerce.number({ invalid_type_error: 'rating must be a number.' }).int().min(1, 'rating must be 1 to 5.').max(5, 'rating must be 1 to 5.').optional(),
  ),
});

export const setVisibilitySchema = z.object({ isVisible: boolField('isVisible') });