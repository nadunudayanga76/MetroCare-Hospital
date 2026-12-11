import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { ERROR_CODES } from '../constants/errorCodes';
import { ApiErrorResponse } from '../types/api.types';
import { AppError } from '../utils/AppError';

interface MongoDuplicateKeyError extends Error {
  code?: number;
  keyValue?: Record<string, unknown>;
}

export function notFoundMiddleware(req: Request, res: Response): void {
  const payload: ApiErrorResponse = {
    success: false,
    error: {
      code: ERROR_CODES.NOT_FOUND,
      message: `Route ${req.method} ${req.originalUrl} not found`
    },
    meta: {
      requestId: req.requestId || 'unknown',
      timestamp: new Date().toISOString()
    }
  };
  res.status(404).json(payload);
}

export function errorMiddleware(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  let statusCode = 500;
  let code: string = ERROR_CODES.INTERNAL_ERROR;
  let message = 'An unexpected internal error occurred';
  let details: ApiErrorResponse['error']['details'];

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    code = err.code;
    message = err.message;
    details = err.details;
  } else if (err instanceof ZodError) {
    statusCode = 422;
    code = ERROR_CODES.VALIDATION_ERROR;
    message = 'Request validation failed';
    details = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message
    }));
  } else if (err instanceof mongoose.Error.CastError) {
    statusCode = 400;
    code = ERROR_CODES.BAD_REQUEST;
    message = `Invalid identifier format for field '${err.path}'`;
  } else if (err instanceof mongoose.Error.ValidationError) {
    statusCode = 422;
    code = ERROR_CODES.VALIDATION_ERROR;
    message = 'Database validation failed';
    details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message
    }));
  } else if (
    err instanceof Error &&
    (err as MongoDuplicateKeyError).code === 11000
  ) {
    const dupErr = err as MongoDuplicateKeyError;
    const fields = dupErr.keyValue ? Object.keys(dupErr.keyValue).join(', ') : 'field';
    statusCode = 409;
    code = ERROR_CODES.DUPLICATE_KEY;
    message = `A record with the same ${fields} already exists`;
  } else if (err instanceof SyntaxError && 'body' in err) {
    statusCode = 400;
    code = ERROR_CODES.BAD_REQUEST;
    message = 'Malformed JSON request payload';
  }

  if (statusCode >= 500) {
    logger.error(
      {
        err,
        requestId: req.requestId,
        method: req.method,
        path: req.originalUrl
      },
      'Unhandled server error'
    );
  } else {
    logger.warn(
      {
        requestId: req.requestId,
        statusCode,
        code,
        method: req.method,
        path: req.originalUrl
      },
      message
    );
  }

  const payload: ApiErrorResponse = {
    success: false,
    error: {
      code,
      message:
        statusCode >= 500 && env.NODE_ENV === 'production'
          ? 'An unexpected internal error occurred'
          : message,
      ...(details ? { details } : {})
    },
    meta: {
      requestId: req.requestId || 'unknown',
      timestamp: new Date().toISOString()
    }
  };

  res.status(statusCode).json(payload);
}
