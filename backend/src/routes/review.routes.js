import { Router } from 'express';
import * as controller from '../controllers/review.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { slugParamSchema } from '../validators/catalog.validators.js';
import {
  createReviewSchema,
  listReviewsQuerySchema,
  reviewIdParam,
  updateReviewSchema,
} from '../validators/review.validators.js';

const customerOnly = [authenticate, requireRole('CUSTOMER')];

export const productReviewRoutes = Router();
productReviewRoutes.get('/:slug/reviews', validate({ params: slugParamSchema, query: listReviewsQuerySchema }), controller.list);
productReviewRoutes.get('/:slug/reviews/summary', validate({ params: slugParamSchema }), controller.summary);
productReviewRoutes.get('/:slug/reviews/mine', ...customerOnly, validate({ params: slugParamSchema }), controller.mine);
productReviewRoutes.post('/:slug/reviews', ...customerOnly, validate({ params: slugParamSchema, body: createReviewSchema }), controller.create);

export const reviewRoutes = Router();
reviewRoutes.use(...customerOnly);
reviewRoutes.patch('/:id', validate({ params: reviewIdParam, body: updateReviewSchema }), controller.update);
reviewRoutes.delete('/:id', validate({ params: reviewIdParam }), controller.remove);