import { Request, Response } from 'express';
import { ApiSuccessResponse, PaginationMeta } from '../types/api.types';

export function sendSuccess<T>(
  req: Request,
  res: Response,
  data: T,
  message = 'Success',
  statusCode = 200,
  pagination?: PaginationMeta
): Response<ApiSuccessResponse<T>> {
  const payload: ApiSuccessResponse<T> = {
    success: true,
    message,
    data,
    ...(pagination ? { pagination } : {}),
    meta: {
      requestId: req.requestId || 'unknown'
    }
  };

  return res.status(statusCode).json(payload);
}

export function buildPaginationMeta(
  page: number,
  limit: number,
  totalItems: number
): PaginationMeta {
  const totalPages = Math.max(1, Math.ceil(totalItems / limit));
  return {
    page,
    limit,
    totalItems,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1
  };
}
