// Mounted inside admin.routes.js, AFTER the router-level guard (authenticate + requireAdmin).
import { Router } from 'express';
import * as c from '../controllers/adminOps.controller.js';
import { validate } from '../middleware/validate.js';
import { idParam } from '../validators/adminCommon.js';
import {
  listAdminOrdersQuerySchema,
  listAdminUsersQuerySchema,
  updateOrderStatusSchema,
  updateUserSchema,
} from '../validators/adminOps.validators.js';

const router = Router();
const orderId = idParam('id', 'Order id');
const userId = idParam('id', 'User id');

router.get('/dashboard', c.getDashboard);

router.get('/orders', validate({ query: listAdminOrdersQuerySchema }), c.listOrders);
router.get('/orders/:id', validate({ params: orderId }), c.getOrder);
router.patch('/orders/:id/status', validate({ params: orderId, body: updateOrderStatusSchema }), c.updateOrderStatus);

router.get('/users', validate({ query: listAdminUsersQuerySchema }), c.listUsers);
router.get('/users/:id', validate({ params: userId }), c.getUser);
router.patch('/users/:id', validate({ params: userId, body: updateUserSchema }), c.updateUser);

export default router;