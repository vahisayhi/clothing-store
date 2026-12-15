import { Router } from 'express';
import * as cartController from '../controllers/cart.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  addItemSchema,
  bulkAddSchema,
  cartItemIdParamSchema,
  updateQuantitySchema,
} from '../validators/cart.validators.js';

const router = Router();

// Cart endpoints are for customers only. Applied once, so no route can be left open.
// Order: 401 (not logged in) -> 403 (admin) -> 400 (validation) -> service rules.
router.use(authenticate, requireRole('CUSTOMER'));

router.get('/', cartController.getCart);
router.post('/items/bulk', validate({ body: bulkAddSchema }), cartController.addBulk);
router.post('/items', validate({ body: addItemSchema }), cartController.addItem);
router.patch('/items/:id', validate({ params: cartItemIdParamSchema, body: updateQuantitySchema }), cartController.updateItem);
router.delete('/items/:id', validate({ params: cartItemIdParamSchema }), cartController.removeItem);

export default router;