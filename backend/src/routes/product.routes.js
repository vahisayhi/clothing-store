// Public routes: no authenticate middleware.
// Order matters: the more specific "/:slug/related" is registered before "/:slug".
import { Router } from 'express';
import * as productController from '../controllers/product.controller.js';
import { validate } from '../middleware/validate.js';
import { listProductsQuerySchema, relatedQuerySchema, slugParamSchema } from '../validators/catalog.validators.js';

const router = Router();

router.get('/', validate({ query: listProductsQuerySchema }), productController.list);
router.get('/:slug/related', validate({ params: slugParamSchema, query: relatedQuerySchema }), productController.related);
router.get('/:slug', validate({ params: slugParamSchema }), productController.getBySlug);

export default router;