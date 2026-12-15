import { Router } from 'express';
import * as controller from '../controllers/outfitFinder.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { recommendSchema, replaceSchema } from '../validators/outfit.validators.js';

const router = Router();

// Customers only. Order: 401 (not logged in) -> 403 (admin) -> 400 (validation) -> service rules.
router.use(authenticate, requireRole('CUSTOMER'));

router.post('/recommend', validate({ body: recommendSchema }), controller.recommend);
router.post('/replace', validate({ body: replaceSchema }), controller.replace);

export default router;