// Thin controllers. The user id always comes from req.user (set by authenticate).
import * as savedOutfits from '../services/savedOutfit.service.js';
import { sendSuccess } from '../utils/response.js';

export async function create(req, res) {
  sendSuccess(res, { savedOutfit: await savedOutfits.createSavedOutfit(req.user.id, req.body) }, { status: 201 });
}

export async function list(req, res) {
  const { items, meta } = await savedOutfits.listSavedOutfits(req.user.id, req.valid.query);
  sendSuccess(res, items, { meta });
}

export async function getById(req, res) {
  sendSuccess(res, { savedOutfit: await savedOutfits.getSavedOutfit(req.user.id, req.valid.params.id) });
}

export async function remove(req, res) {
  await savedOutfits.deleteSavedOutfit(req.user.id, req.valid.params.id);
  sendSuccess(res, null);
}