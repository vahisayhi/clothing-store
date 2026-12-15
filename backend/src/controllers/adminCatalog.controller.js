// Thin controllers for products, variants, images, product styles, categories and styles.
import * as categories from '../services/adminCategory.service.js';
import * as images from '../services/adminImage.service.js';
import * as products from '../services/adminProduct.service.js';
import * as styles from '../services/adminStyle.service.js';
import * as variants from '../services/adminVariant.service.js';
import { sendSuccess } from '../utils/response.js';

// ───── products ─────
export async function listProducts(req, res) {
  const { items, meta } = await products.listProducts(req.valid.query);
  sendSuccess(res, items, { meta });
}
export async function getProduct(req, res) {
  sendSuccess(res, { product: await products.getProduct(req.valid.params.id) });
}
export async function createProduct(req, res) {
  sendSuccess(res, { product: await products.createProduct(req.body) }, { status: 201 });
}
export async function updateProduct(req, res) {
  sendSuccess(res, { product: await products.updateProduct(req.valid.params.id, req.body) });
}
export async function deleteProduct(req, res) {
  await products.deleteProduct(req.valid.params.id);
  sendSuccess(res, null);
}
export async function setProductStyles(req, res) {
  sendSuccess(res, await products.setProductStyles(req.valid.params.productId, req.body.styleIds));
}

// ───── variants ─────
export async function createVariant(req, res) {
  sendSuccess(res, { variant: await variants.createVariant(req.valid.params.productId, req.body) }, { status: 201 });
}
export async function updateVariant(req, res) {
  sendSuccess(res, { variant: await variants.updateVariant(req.valid.params.variantId, req.body) });
}
export async function deleteVariant(req, res) {
  await variants.deleteVariant(req.valid.params.variantId);
  sendSuccess(res, null);
}

// ───── images ─────
export async function createImage(req, res) {
  sendSuccess(res, await images.createImage(req.valid.params.productId, req.body), { status: 201 });
}
export async function updateImage(req, res) {
  sendSuccess(res, await images.updateImage(req.valid.params.imageId, req.body));
}
export async function deleteImage(req, res) {
  sendSuccess(res, await images.deleteImage(req.valid.params.imageId));
}

// ───── categories ─────
export async function listCategories(req, res) {
  sendSuccess(res, await categories.listCategories());
}
export async function createCategory(req, res) {
  sendSuccess(res, { category: await categories.createCategory(req.body) }, { status: 201 });
}
export async function updateCategory(req, res) {
  sendSuccess(res, { category: await categories.updateCategory(req.valid.params.id, req.body) });
}
export async function deleteCategory(req, res) {
  await categories.deleteCategory(req.valid.params.id);
  sendSuccess(res, null);
}

// ───── styles ─────
export async function listStyles(req, res) {
  sendSuccess(res, await styles.listStyles());
}
export async function createStyle(req, res) {
  sendSuccess(res, { style: await styles.createStyle(req.body) }, { status: 201 });
}
export async function updateStyle(req, res) {
  sendSuccess(res, { style: await styles.updateStyle(req.valid.params.id, req.body) });
}
export async function deleteStyle(req, res) {
  await styles.deleteStyle(req.valid.params.id);
  sendSuccess(res, null);
}