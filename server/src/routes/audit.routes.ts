import { Router } from 'express';
import { PERMISSIONS } from '../constants/permissions';
import { authenticate } from '../middlewares/auth.middleware';
import { authorizePermission } from '../middlewares/rbac.middleware';
import { listAuditLogs } from '../services/audit.service';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const auditRouter = Router();

auditRouter.use(authenticate);
auditRouter.get(
  '/',
  authorizePermission(PERMISSIONS.AUDIT_LOGS_READ),
  asyncHandler(async (req, res) => {
    const result = await listAuditLogs(req.query as Record<string, unknown>);
    sendSuccess(
      req,
      res,
      result.items,
      'Audit logs retrieved successfully',
      200,
      result.pagination
    );
  })
);
