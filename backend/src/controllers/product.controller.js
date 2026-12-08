import * as productService from '../services/product.service.js';
import { sendSuccess } from '../utils/response.js';

export async function list(req, res) {
  const { items, meta } = await productService.listProducts(req.valid.query);
  sendSuccess(res, items, { meta });
}

export async function getBySlug(req, res) {
  const product = await productService.getProductBySlug(req.valid.params.slug);
  sendSuccess(res, { product });
}

export async function related(req, res) {
  const items = await productService.getRelatedProducts(req.valid.params.slug, req.valid.query.limit);
  sendSuccess(res, items);
}