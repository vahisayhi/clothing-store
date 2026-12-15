// Central router mounted at /api. Each new module adds one router.use() line here.
import { Router } from 'express';
import { prisma } from '../prisma/client.js';
import { sendSuccess } from '../utils/response.js';
import adminRoutes from './admin.routes.js';
import authRoutes from './auth.routes.js';
import cartRoutes from './cart.routes.js';
import categoryRoutes from './category.routes.js';
import orderRoutes from './order.routes.js';
import outfitFinderRoutes from './outfitFinder.routes.js';
import productRoutes from './product.routes.js';
import savedOutfitRoutes from './savedOutfit.routes.js';
import styleRoutes from './style.routes.js';
import userRoutes from './user.routes.js';
import { productReviewRoutes, reviewRoutes } from './review.routes.js';
const router = Router();

router.get('/health', async (req, res) => {
  await prisma.$queryRaw`SELECT 1`; // fails with a 500 if the database is unreachable
  sendSuccess(res, { status: 'ok', database: 'up', time: new Date().toISOString() });
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/categories', categoryRoutes);
router.use('/styles', styleRoutes);
router.use('/products', productRoutes);
router.use('/products', productReviewRoutes);
router.use('/reviews', reviewRoutes);
router.use('/cart', cartRoutes);
router.use('/orders', orderRoutes);
router.use('/outfit-finder', outfitFinderRoutes);
router.use('/saved-outfits', savedOutfitRoutes);
router.use('/admin', adminRoutes);

export default router;