import * as categoryService from '../services/category.service.js';
import { sendSuccess } from '../utils/response.js';

export async function list(req, res) {
  sendSuccess(res, await categoryService.listCategories());
}

export async function getBySlug(req, res) {
  const category = await categoryService.getCategoryBySlug(req.valid.params.slug);
  sendSuccess(res, { category });
}