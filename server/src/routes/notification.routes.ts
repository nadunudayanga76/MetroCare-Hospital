import { Router } from 'express';
import { PERMISSIONS } from '../constants/permissions';
import { authenticate } from '../middlewares/auth.middleware';
import { authorizePermission } from '../middlewares/rbac.middleware';
import * as notificationService from '../services/notification.service';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const notificationRouter = Router();
notificationRouter.use(authenticate);

notificationRouter.get(
  '/',
  authorizePermission(PERMISSIONS.NOTIFICATIONS_READ_SELF),
  asyncHandler(async (req, res) => {
    const result = await notificationService.listUserNotifications(
      req.user!.userId,
      req.query as Record<string, unknown>
    );
    sendSuccess(
      req,
      res,
      { items: result.items, unreadCount: result.unreadCount },
      'Notifications retrieved',
      200,
      result.pagination
    );
  })
);

notificationRouter.patch(
  '/read-all',
  authorizePermission(PERMISSIONS.NOTIFICATIONS_UPDATE_SELF),
  asyncHandler(async (req, res) => {
    await notificationService.markAllNotificationsRead(req.user!.userId);
    sendSuccess(req, res, null, 'All notifications marked as read');
  })
);

notificationRouter.patch(
  '/:id/read',
  authorizePermission(PERMISSIONS.NOTIFICATIONS_UPDATE_SELF),
  asyncHandler(async (req, res) => {
    const updated = await notificationService.markNotificationRead(req.user!.userId, req.params.id);
    sendSuccess(req, res, updated, 'Notification marked as read');
  })
);
