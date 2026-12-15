import * as notifications from '../services/notification.service.js';
import * as reviews from '../services/review.service.js';
import { sendSuccess } from '../utils/response.js';

export async function listNotifications(req, res) {
  const { items, meta } = await notifications.listNotifications(req.valid.query);
  sendSuccess(res, items, { meta });
}

export async function unreadCount(req, res) {
  sendSuccess(res, { count: await notifications.unreadCount() });
}

export async function markRead(req, res) {
  sendSuccess(res, { notification: await notifications.markRead(req.valid.params.id) });
}

export async function markAllRead(req, res) {
  sendSuccess(res, { updated: await notifications.markAllRead() });
}

export async function listReviews(req, res) {
  const { items, meta } = await reviews.listAdmin(req.valid.query);
  sendSuccess(res, items, { meta });
}

export async function setReviewVisibility(req, res) {
  sendSuccess(res, { review: await reviews.setVisibility(req.valid.params.id, req.body.isVisible) });
}

export async function removeReview(req, res) {
  await reviews.removeAdmin(req.valid.params.id);
  sendSuccess(res, null);
}