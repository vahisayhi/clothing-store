import * as reviews from '../services/review.service.js';
import { sendSuccess } from '../utils/response.js';

export async function list(req, res) {
  const { items, meta } = await reviews.listPublic(req.valid.params.slug, req.valid.query);
  sendSuccess(res, items, { meta });
}

export async function summary(req, res) {
  sendSuccess(res, { summary: await reviews.getSummary(req.valid.params.slug) });
}

export async function mine(req, res) {
  sendSuccess(res, await reviews.getMine(req.user.id, req.valid.params.slug));
}

export async function create(req, res) {
  sendSuccess(res, { review: await reviews.create(req.user.id, req.valid.params.slug, req.body) }, { status: 201 });
}

export async function update(req, res) {
  sendSuccess(res, { review: await reviews.update(req.user.id, req.valid.params.id, req.body) });
}

export async function remove(req, res) {
  await reviews.remove(req.user.id, req.valid.params.id);
  sendSuccess(res, null);
}