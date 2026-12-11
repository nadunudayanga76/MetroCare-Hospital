import { NextFunction, Request, Response } from 'express';
import { PermissionKey } from '../constants/permissions';
import { RoleCode } from '../constants/roles';
import { recordAuditLog } from '../services/audit.service';
import { ForbiddenError, UnauthorizedError } from '../utils/AppError';

/**
 * Requires the authenticated user to hold at least ONE of the specified permissions
 * (or ALL if requireAll = true).
 */
export function authorizePermission(
  requiredPermissions: PermissionKey | PermissionKey[],
  requireAll = false
) {
  const list = Array.isArray(requiredPermissions) ? requiredPermissions : [requiredPermissions];

  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError());
      return;
    }

    const userPerms = new Set(req.user.permissions);
    const hasAccess = requireAll
      ? list.every((perm) => userPerms.has(perm))
      : list.some((perm) => userPerms.has(perm));

    if (!hasAccess) {
      void recordAuditLog({
        req,
        action: 'RBAC_ACCESS_DENIED',
        resourceType: req.baseUrl || 'API',
        resourceId: req.originalUrl,
        status: 'DENIED',
        metadata: { requiredPermissions: list }
      });
      next(new ForbiddenError('Insufficient permissions for this operation'));
      return;
    }

    next();
  };
}

export function authorizeRole(...allowedRoles: RoleCode[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError());
      return;
    }

    if (!allowedRoles.includes(req.user.roleCode)) {
      void recordAuditLog({
        req,
        action: 'RBAC_ROLE_DENIED',
        resourceType: req.baseUrl || 'API',
        resourceId: req.originalUrl,
        status: 'DENIED',
        metadata: { allowedRoles }
      });
      next(new ForbiddenError('Your role is not authorized to access this resource'));
      return;
    }

    next();
  };
}
