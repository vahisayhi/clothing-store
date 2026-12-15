// Thin controllers. The user id always comes from req.user (set by authenticate).
import * as cartService from '../services/cart.service.js';
import { sendSuccess } from '../utils/response.js';

export async function getCart(req, res) {
  sendSuccess(res, { cart: await cartService.getCart(req.user.id) });
}

export async function addItem(req, res) {
  const { variantId, quantity } = req.body;
  sendSuccess(res, { cart: await cartService.addItems(req.user.id, [{ variantId, quantity }]) });
}

export async function addBulk(req, res) {
  sendSuccess(res, { cart: await cartService.addItems(req.user.id, req.body.items, { bulk: true }) });
}

export async function updateItem(req, res) {
  const cart = await cartService.updateItemQuantity(req.user.id, req.valid.params.id, req.body.quantity);
  sendSuccess(res, { cart });
}

export async function removeItem(req, res) {
  sendSuccess(res, { cart: await cartService.removeItem(req.user.id, req.valid.params.id) });
}