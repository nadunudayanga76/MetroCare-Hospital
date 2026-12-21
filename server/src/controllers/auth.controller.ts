import { CookieOptions, Request, Response } from 'express';
import { env } from '../config/env';
import { CSRF_COOKIE_NAME } from '../middlewares/csrf.middleware';
import * as authService from '../services/auth.service';
import { UnauthorizedError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

const REFRESH_COOKIE_NAME = 'hms_refresh_token';

function getRefreshCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE || env.NODE_ENV === 'production',
    sameSite: env.COOKIE_SAME_SITE,
    path: `${env.API_PREFIX}/auth`,
    maxAge: 7 * 24 * 60 * 60 * 1000
  };
}

function getCsrfCookieOptions(): CookieOptions {
  return {
    httpOnly: false,
    secure: env.COOKIE_SECURE || env.NODE_ENV === 'production',
    sameSite: env.COOKIE_SAME_SITE,
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000
  };
}

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { identifier, password } = req.body as { identifier: string; password: string };
  const result = await authService.loginUser(identifier, password, req);

  res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());
  res.cookie(CSRF_COOKIE_NAME, result.csrfToken, getCsrfCookieOptions());

  sendSuccess(
    req,
    res,
    {
      accessToken: result.accessToken,
      csrfToken: result.csrfToken,
      user: result.user
    },
    'Signed in successfully'
  );
});

export const registerPatient = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.registerPatientUser(req.body, req);

  res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());
  res.cookie(CSRF_COOKIE_NAME, result.csrfToken, getCsrfCookieOptions());

  sendSuccess(
    req,
    res,
    {
      accessToken: result.accessToken,
      csrfToken: result.csrfToken,
      user: result.user
    },
    'Patient account created successfully',
    201
  );
});

export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
  if (!rawToken || typeof rawToken !== 'string') {
    throw new UnauthorizedError('Refresh token cookie is missing');
  }

  const result = await authService.rotateRefreshToken(rawToken, req);

  res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());
  res.cookie(CSRF_COOKIE_NAME, result.csrfToken, getCsrfCookieOptions());

  sendSuccess(
    req,
    res,
    {
      accessToken: result.accessToken,
      csrfToken: result.csrfToken,
      user: result.user
    },
    'Session refreshed'
  );
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
  await authService.logoutSession(typeof rawToken === 'string' ? rawToken : undefined, req);

  res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieOptions());
  res.clearCookie(CSRF_COOKIE_NAME, getCsrfCookieOptions());

  sendSuccess(req, res, null, 'Signed out successfully');
});

export const logoutAll = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new UnauthorizedError();
  await authService.logoutAllSessions(req.user.userId, req);

  res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieOptions());
  res.clearCookie(CSRF_COOKIE_NAME, getCsrfCookieOptions());

  sendSuccess(req, res, null, 'Signed out from all active sessions');
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new UnauthorizedError();
  sendSuccess(req, res, req.user, 'Authenticated user retrieved');
});

export const updateProfile = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new UnauthorizedError();
  const updated = await authService.updateOwnProfile(req.user.userId, req.body, req);
  sendSuccess(req, res, updated, 'Profile updated successfully');
});

export const changePassword = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new UnauthorizedError();
  const { currentPassword, newPassword } = req.body as {
    currentPassword: string;
    newPassword: string;
  };
  await authService.changeOwnPassword(req.user.userId, currentPassword, newPassword, req);

  res.clearCookie(REFRESH_COOKIE_NAME, { path: `${env.API_PREFIX}/auth` });
  res.clearCookie(CSRF_COOKIE_NAME, { path: '/' });

  sendSuccess(req, res, null, 'Password updated successfully. Please sign in again.');
});

export const forgotPassword = asyncHandler(async (req: Request, res: Response) => {
  const { email } = req.body as { email: string };
  const result = await authService.initiateForgotPassword(email, req);

  sendSuccess(
    req,
    res,
    result,
    'If an active account matches that email, password reset instructions have been issued.'
  );
});

export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  const { token, newPassword } = req.body as { token: string; newPassword: string };
  await authService.completePasswordReset(token, newPassword, req);
  sendSuccess(req, res, null, 'Password has been reset successfully. You may now sign in.');
});
