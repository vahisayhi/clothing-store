import { Router } from 'express';
import * as orderController from '../controllers/order.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  cancelOrderSchema,
  checkoutSchema,
  listOrdersQuerySchema,
  orderIdParamSchema,
} from '../validators/order.validators.js';

const router = Router();

// Customer order endpoints. Admin order management is module 3.7 under /admin.
// Order: 401 (not logged in) -> 403 (admin) -> 400 (validation) -> service rules.
router.use(authenticate, requireRole('CUSTOMER'));

router.post('/', validate({ body: checkoutSchema }), orderController.create);
router.get('/', validate({ query: listOrdersQuerySchema }), orderController.list);
router.get('/:id', validate({ params: orderIdParamSchema }), orderController.getById);
router.patch('/:id/cancel', validate({ params: orderIdParamSchema, body: cancelOrderSchema }), orderController.cancel);

export default router;