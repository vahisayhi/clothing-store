import { Router } from 'express';
import * as controller from '../controllers/savedOutfit.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createSavedOutfitSchema,
  listSavedOutfitsQuerySchema,
  savedOutfitIdParamSchema,
} from '../validators/outfit.validators.js';

const router = Router();

router.use(authenticate, requireRole('CUSTOMER'));

router.get('/', validate({ query: listSavedOutfitsQuerySchema }), controller.list);
router.post('/', validate({ body: createSavedOutfitSchema }), controller.create);
router.get('/:id', validate({ params: savedOutfitIdParamSchema }), controller.getById);
router.delete('/:id', validate({ params: savedOutfitIdParamSchema }), controller.remove);

export default router;