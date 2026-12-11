import { Router } from 'express';
import { ROLES } from '../config/constants.js';
import {
  changePassword,
  forgotPassword,
  login,
  logout,
  me,
  register,
  resetPassword,
} from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authRateLimiter } from '../middleware/rateLimiter.js';
import { authorize } from '../middleware/roleMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from '../validators/authValidator.js';

const router = Router();

router.post('/login', authRateLimiter, validateRequest(loginSchema), login);
router.post(
  '/register',
  protect,
  authorize(ROLES.ADMIN),
  validateRequest(registerSchema),
  register
);
router.post('/logout', logout);
router.get('/me', protect, me);
router.post(
  '/forgot-password',
  authRateLimiter,
  validateRequest(forgotPasswordSchema),
  forgotPassword
);
router.post(
  '/reset-password',
  authRateLimiter,
  validateRequest(resetPasswordSchema),
  resetPassword
);
router.patch('/change-password', protect, validateRequest(changePasswordSchema), changePassword);

export default router;

