import { Request, Response } from 'express';
import * as notificationService from '../services/notification.service';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const listNotifications = asyncHandler(async (req: Request, res: Response) => {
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
});

export const markAllRead = asyncHandler(async (req: Request, res: Response) => {
  await notificationService.markAllNotificationsRead(req.user!.userId);
  sendSuccess(req, res, null, 'All notifications marked as read');
});

export const markRead = asyncHandler(async (req: Request, res: Response) => {
  const updated = await notificationService.markNotificationRead(req.user!.userId, req.params.id);
  sendSuccess(req, res, updated, 'Notification marked as read');
});
