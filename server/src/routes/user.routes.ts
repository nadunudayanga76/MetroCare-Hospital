import { Router } from 'express';
import { PERMISSIONS } from '../constants/permissions';
import * as userController from '../controllers/user.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { authorizePermission } from '../middlewares/rbac.middleware';
import { validateRequest } from '../middlewares/validate.middleware';
import {
  createUserSchema,
  toggleUserStatusSchema,
  updateRolePermissionsSchema,
  updateUserSchema
} from '../validators/user.validator';

export const userRouter = Router();
export const roleRouter = Router();

userRouter.use(authenticate);

userRouter.get('/', authorizePermission(PERMISSIONS.USERS_READ), userController.getUsers);
userRouter.post(
  '/',
  authorizePermission(PERMISSIONS.USERS_CREATE),
  validateRequest(createUserSchema),
  userController.createUser
);
userRouter.get('/:id', authorizePermission(PERMISSIONS.USERS_READ), userController.getUser);
userRouter.patch(
  '/:id',
  authorizePermission(PERMISSIONS.USERS_UPDATE),
  validateRequest(updateUserSchema),
  userController.updateUser
);
userRouter.patch(
  '/:id/status',
  authorizePermission(PERMISSIONS.USERS_DEACTIVATE),
  validateRequest(toggleUserStatusSchema),
  userController.toggleStatus
);

roleRouter.use(authenticate);
roleRouter.get('/', authorizePermission(PERMISSIONS.ROLES_MANAGE), userController.getRoles);
roleRouter.patch(
  '/:id/permissions',
  authorizePermission(PERMISSIONS.ROLES_MANAGE),
  validateRequest(updateRolePermissionsSchema),
  userController.updateRolePermissions
);
