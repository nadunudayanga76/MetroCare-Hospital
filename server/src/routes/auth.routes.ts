import { Router } from 'express';
import * as authController from '../controllers/auth.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { verifyCsrfToken } from '../middlewares/csrf.middleware';
import { authRateLimiter } from '../middlewares/rateLimit.middleware';
import { validateRequest } from '../middlewares/validate.middleware';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerPatientSchema,
  resetPasswordSchema,
  updateProfileSchema
} from '../validators/auth.validator';

export const authRouter = Router();

authRouter.post('/login', authRateLimiter, validateRequest(loginSchema), authController.login);
authRouter.post(
  '/register-patient',
  authRateLimiter,
  validateRequest(registerPatientSchema),
  authController.registerPatient
);
authRouter.post('/refresh', verifyCsrfToken, authController.refresh);
authRouter.post('/logout', verifyCsrfToken, authController.logout);
authRouter.post('/logout-all', authenticate, authController.logoutAll);
authRouter.get('/me', authenticate, authController.me);
authRouter.patch(
  '/profile',
  authenticate,
  validateRequest(updateProfileSchema),
  authController.updateProfile
);
authRouter.patch(
  '/change-password',
  authenticate,
  validateRequest(changePasswordSchema),
  authController.changePassword
);
authRouter.post(
  '/forgot-password',
  authRateLimiter,
  validateRequest(forgotPasswordSchema),
  authController.forgotPassword
);
authRouter.post(
  '/reset-password',
  authRateLimiter,
  validateRequest(resetPasswordSchema),
  authController.resetPassword
);
