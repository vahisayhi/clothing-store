// Mounted inside admin.routes.js, AFTER the router-level guard (authenticate + requireAdmin).
import { Router } from 'express';
import * as c from '../controllers/adminCatalog.controller.js';
import { validate } from '../middleware/validate.js';
import { idParam } from '../validators/adminCommon.js';
import {
  createCategorySchema,
  createImageSchema,
  createProductSchema,
  createStyleSchema,
  createVariantSchema,
  listAdminProductsQuerySchema,
  setProductStylesSchema,
  updateCategorySchema,
  updateImageSchema,
  updateProductSchema,
  updateStyleSchema,
  updateVariantSchema,
} from '../validators/adminCatalog.validators.js';

const router = Router();
const productById = idParam('id', 'Product id');
const productIdParam = idParam('productId', 'Product id');
const variantIdParam = idParam('variantId', 'Variant id');
const imageIdParam = idParam('imageId', 'Image id');
const categoryById = idParam('id', 'Category id');
const styleById = idParam('id', 'Style id');

// Products
router.get('/products', validate({ query: listAdminProductsQuerySchema }), c.listProducts);
router.post('/products', validate({ body: createProductSchema }), c.createProduct);
router.get('/products/:id', validate({ params: productById }), c.getProduct);
router.patch('/products/:id', validate({ params: productById, body: updateProductSchema }), c.updateProduct);
router.delete('/products/:id', validate({ params: productById }), c.deleteProduct);
router.put('/products/:productId/styles', validate({ params: productIdParam, body: setProductStylesSchema }), c.setProductStyles);

// Variants
router.post('/products/:productId/variants', validate({ params: productIdParam, body: createVariantSchema }), c.createVariant);
router.patch('/variants/:variantId', validate({ params: variantIdParam, body: updateVariantSchema }), c.updateVariant);
router.delete('/variants/:variantId', validate({ params: variantIdParam }), c.deleteVariant);

// Images
router.post('/products/:productId/images', validate({ params: productIdParam, body: createImageSchema }), c.createImage);
router.patch('/images/:imageId', validate({ params: imageIdParam, body: updateImageSchema }), c.updateImage);
router.delete('/images/:imageId', validate({ params: imageIdParam }), c.deleteImage);

// Categories
router.get('/categories', c.listCategories);
router.post('/categories', validate({ body: createCategorySchema }), c.createCategory);
router.patch('/categories/:id', validate({ params: categoryById, body: updateCategorySchema }), c.updateCategory);
router.delete('/categories/:id', validate({ params: categoryById }), c.deleteCategory);

// Styles
router.get('/styles', c.listStyles);
router.post('/styles', validate({ body: createStyleSchema }), c.createStyle);
router.patch('/styles/:id', validate({ params: styleById, body: updateStyleSchema }), c.updateStyle);
router.delete('/styles/:id', validate({ params: styleById }), c.deleteStyle);

export default router;