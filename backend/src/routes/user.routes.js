import { Router } from 'express';
import * as userController from '../controllers/user.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { changePasswordSchema, updateProfileSchema } from '../validators/user.validators.js';

const router = Router();

// Every route here needs a logged-in user (any role)
router.use(authenticate);

router.get('/me', userController.getMe);
router.patch('/me', validate({ body: updateProfileSchema }), userController.updateMe);
// The rate limiter also slows down someone guessing the current password with a stolen session
router.patch('/me/password', authLimiter, validate({ body: changePasswordSchema }), userController.changePassword);

export default router;