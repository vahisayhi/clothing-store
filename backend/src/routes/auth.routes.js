import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authLimiter, otpLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import {
  emailOnlySchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyOtpSchema,
} from '../validators/auth.validators.js';

const router = Router();

router.post('/register', authLimiter, validate({ body: registerSchema }), authController.register);
router.post('/login', authLimiter, validate({ body: loginSchema }), authController.login);
router.post('/logout', authController.logout);
router.get('/me', authenticate, authController.me);

router.post('/verify-email', otpLimiter, validate({ body: verifyOtpSchema }), authController.verifyEmail);
router.post('/resend-verification', otpLimiter, validate({ body: emailOnlySchema }), authController.resendVerification);
router.post('/forgot-password', otpLimiter, validate({ body: emailOnlySchema }), authController.forgotPassword);
router.post('/forgot-password/verify', otpLimiter, validate({ body: verifyOtpSchema }), authController.verifyResetCode);
router.post('/reset-password', otpLimiter, validate({ body: resetPasswordSchema }), authController.resetPassword);

export default router;