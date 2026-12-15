import * as styleService from '../services/style.service.js';
import { sendSuccess } from '../utils/response.js';

export async function list(req, res) {
  sendSuccess(res, await styleService.listStyles());
}