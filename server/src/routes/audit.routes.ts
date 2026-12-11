import { Router } from 'express';
import { PERMISSIONS } from '../constants/permissions';
import * as auditController from '../controllers/audit.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { authorizePermission } from '../middlewares/rbac.middleware';

export const auditRouter = Router();
auditRouter.use(authenticate);
auditRouter.get('/', authorizePermission(PERMISSIONS.AUDIT_LOGS_READ), auditController.getAuditLogs);
