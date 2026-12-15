import { Router } from 'express';
import * as categoryController from '../controllers/category.controller.js';
import { validate } from '../middleware/validate.js';
import { slugParamSchema } from '../validators/catalog.validators.js';

const router = Router();

// Public: no authenticate middleware, so even an invalid cookie does not matter here
router.get('/', categoryController.list);
router.get('/:slug', validate({ params: slugParamSchema }), categoryController.getBySlug);

export default router;