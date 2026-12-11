import crypto from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { ERROR_CODES } from '../constants/errorCodes';
import { AppError } from '../utils/AppError';

export const CSRF_COOKIE_NAME = 'csrf_token';

export function verifyCsrfToken(req: Request, _res: Response, next: NextFunction): void {
  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.header('X-CSRF-Token');

  if (
    typeof cookieToken !== 'string' ||
    typeof headerToken !== 'string' ||
    cookieToken.length === 0 ||
    cookieToken.length !== headerToken.length
  ) {
    next(new AppError(403, ERROR_CODES.CSRF_INVALID, 'Invalid or missing CSRF token'));
    return;
  }

  const valid = crypto.timingSafeEqual(Buffer.from(cookieToken), Buffer.from(headerToken));
  if (!valid) {
    next(new AppError(403, ERROR_CODES.CSRF_INVALID, 'CSRF token verification failed'));
    return;
  }

  next();
}
