// Thin controllers. Recommendations are stateless: nothing is stored.
import * as finder from '../services/outfitFinder.service.js';
import { sendSuccess } from '../utils/response.js';

export async function recommend(req, res) {
  sendSuccess(res, await finder.recommend(req.body));
}

export async function replace(req, res) {
  sendSuccess(res, await finder.replaceItem(req.body));
}