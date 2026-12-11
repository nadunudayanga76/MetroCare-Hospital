import { Router } from 'express';
import { PERMISSIONS } from '../constants/permissions';
import * as notificationController from '../controllers/notification.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { authorizePermission } from '../middlewares/rbac.middleware';

export const notificationRouter = Router();
notificationRouter.use(authenticate);
notificationRouter.get(
  '/',
  authorizePermission(PERMISSIONS.NOTIFICATIONS_READ_SELF),
  notificationController.listNotifications
);
notificationRouter.patch(
  '/read-all',
  authorizePermission(PERMISSIONS.NOTIFICATIONS_UPDATE_SELF),
  notificationController.markAllRead
);
notificationRouter.patch(
  '/:id/read',
  authorizePermission(PERMISSIONS.NOTIFICATIONS_UPDATE_SELF),
  notificationController.markRead
);
