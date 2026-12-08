// Thin controllers. The user id always comes from req.user (set by authenticate).
import * as orderService from '../services/order.service.js';
import { sendSuccess } from '../utils/response.js';

export async function create(req, res) {
  const order = await orderService.checkout(req.user.id, req.body);
  sendSuccess(res, { order }, { status: 201 });
}

export async function list(req, res) {
  const { items, meta } = await orderService.listOrders(req.user.id, req.valid.query);
  sendSuccess(res, items, { meta });
}

export async function getById(req, res) {
  sendSuccess(res, { order: await orderService.getOrder(req.user.id, req.valid.params.id) });
}

export async function cancel(req, res) {
  const order = await orderService.cancelOrder(req.user.id, req.valid.params.id, req.body.reason);
  sendSuccess(res, { order });
}