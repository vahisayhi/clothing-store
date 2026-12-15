// Every route in this file requires an ADMIN. The guard is applied once at router level,
// so a future admin route cannot accidentally be left unprotected.
// Guest -> 401, CUSTOMER -> 403, ADMIN -> allowed.
import { Router } from 'express';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { sendSuccess } from '../utils/response.js';
import adminCatalogRoutes from './adminCatalog.routes.js';
import adminOpsRoutes from './adminOps.routes.js';
import adminEngagementRoutes from './adminEngagement.routes.js';

const router = Router();

router.use(authenticate, requireAdmin);

// Smoke-test endpoint for authorization (kept as a handy check).
router.get('/ping', (req, res) => {
  sendSuccess(res, { message: 'Admin access confirmed.', user: { id: req.user.id, role: req.user.role } });
});

router.use(adminOpsRoutes); // dashboard, orders, users
router.use(adminCatalogRoutes); // products, variants, images, product styles, categories, styles
router.use(adminEngagementRoutes);
export default router;