import { Router } from 'express';
import { PERMISSIONS } from '../constants/permissions';
import * as deptController from '../controllers/department.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { authorizePermission } from '../middlewares/rbac.middleware';
import { validateRequest } from '../middlewares/validate.middleware';
import { createDepartmentSchema, updateDepartmentSchema } from '../validators/core.validator';

export const departmentRouter = Router();
departmentRouter.use(authenticate);

departmentRouter.get('/', authorizePermission(PERMISSIONS.DEPARTMENTS_READ), deptController.list);
departmentRouter.post(
  '/',
  authorizePermission(PERMISSIONS.DEPARTMENTS_CREATE),
  validateRequest(createDepartmentSchema),
  deptController.create
);
departmentRouter.get('/:id', authorizePermission(PERMISSIONS.DEPARTMENTS_READ), deptController.getOne);
departmentRouter.patch(
  '/:id',
  authorizePermission(PERMISSIONS.DEPARTMENTS_UPDATE),
  validateRequest(updateDepartmentSchema),
  deptController.update
);
