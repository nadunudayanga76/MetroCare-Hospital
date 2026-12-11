import crypto from 'crypto';
import { NextFunction, Request, Response } from 'express';

export function requestIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.header('X-Request-Id');
  const requestId =
    incoming && /^[a-zA-Z0-9_-]{8,64}$/.test(incoming)
      ? incoming
      : `req_${crypto.randomBytes(8).toString('hex')}`;

  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
}
