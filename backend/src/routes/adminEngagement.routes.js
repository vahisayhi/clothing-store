import { Router } from 'express';
import * as controller from '../controllers/adminEngagement.controller.js';
import { validate } from '../middleware/validate.js';
import { listNotificationsQuerySchema } from '../validators/notification.validators.js';
import {
  listAdminReviewsQuerySchema,
  notificationIdParam,
  reviewIdParam,
  setVisibilitySchema,
} from '../validators/review.validators.js';

const router = Router();

router.get('/notifications', validate({ query: listNotificationsQuerySchema }), controller.listNotifications);
router.get('/notifications/unread-count', controller.unreadCount);
router.patch('/notifications/read-all', controller.markAllRead);
router.patch('/notifications/:id/read', validate({ params: notificationIdParam }), controller.markRead);

router.get('/reviews', validate({ query: listAdminReviewsQuerySchema }), controller.listReviews);
router.patch('/reviews/:id/visibility', validate({ params: reviewIdParam, body: setVisibilitySchema }), controller.setReviewVisibility);
router.delete('/reviews/:id', validate({ params: reviewIdParam }), controller.removeReview);

export default router;