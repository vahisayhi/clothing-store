// Thin controllers for the dashboard, orders and users. The acting admin always comes from req.user.
import * as dashboard from '../services/adminDashboard.service.js';
import * as orders from '../services/adminOrder.service.js';
import * as users from '../services/adminUser.service.js';
import { sendSuccess } from '../utils/response.js';

export async function getDashboard(req, res) {
  sendSuccess(res, { dashboard: await dashboard.getDashboard() });
}

export async function listOrders(req, res) {
  const { items, meta } = await orders.listOrders(req.valid.query);
  sendSuccess(res, items, { meta });
}
export async function getOrder(req, res) {
  sendSuccess(res, { order: await orders.getOrder(req.valid.params.id) });
}
export async function updateOrderStatus(req, res) {
  sendSuccess(res, { order: await orders.updateOrderStatus(req.user.id, req.valid.params.id, req.body) });
}

export async function listUsers(req, res) {
  const { items, meta } = await users.listUsers(req.valid.query);
  sendSuccess(res, items, { meta });
}
export async function getUser(req, res) {
  sendSuccess(res, { user: await users.getUser(req.valid.params.id) });
}
export async function updateUser(req, res) {
  sendSuccess(res, { user: await users.updateUser(req.user.id, req.valid.params.id, req.body) });
}