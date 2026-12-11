import { Request, Response } from 'express';
import { listAuditLogs } from '../services/audit.service';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const getAuditLogs = asyncHandler(async (req: Request, res: Response) => {
  const result = await listAuditLogs(req.query as Record<string, unknown>);
  sendSuccess(req, res, result.items, 'Audit logs retrieved successfully', 200, result.pagination);
});
