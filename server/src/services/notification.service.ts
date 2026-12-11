import { NotificationModel, NotificationType } from '../models/Notification.model';
import { buildPaginationMeta } from '../utils/apiResponse';
import { parsePagination } from '../utils/pagination';

export async function createNotification(params: {
  recipientUserId: string;
  type: NotificationType;
  title: string;
  message: string;
  resourceType?: string;
  resourceId?: string;
}): Promise<void> {
  await NotificationModel.create({
    recipientUserId: params.recipientUserId,
    type: params.type,
    title: params.title,
    message: params.message,
    resourceType: params.resourceType,
    resourceId: params.resourceId
  });
}

export async function createBulkNotifications(
  recipientUserIds: string[],
  payload: {
    type: NotificationType;
    title: string;
    message: string;
    resourceType?: string;
    resourceId?: string;
  }
): Promise<void> {
  if (recipientUserIds.length === 0) return;
  const uniqueIds = Array.from(new Set(recipientUserIds));
  await NotificationModel.insertMany(
    uniqueIds.map((uid) => ({
      recipientUserId: uid,
      ...payload
    }))
  );
}

export async function listUserNotifications(userId: string, query: Record<string, unknown>) {
  const { page, limit, skip } = parsePagination(query, ['createdAt'], 'createdAt', 'desc');
  const filter: Record<string, unknown> = { recipientUserId: userId };
  if (query.isRead === 'true') filter.isRead = true;
  else if (query.isRead === 'false') filter.isRead = false;

  const [items, totalItems, unreadCount] = await Promise.all([
    NotificationModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    NotificationModel.countDocuments(filter),
    NotificationModel.countDocuments({ recipientUserId: userId, isRead: false })
  ]);

  return {
    items,
    unreadCount,
    pagination: buildPaginationMeta(page, limit, totalItems)
  };
}

export async function markNotificationRead(userId: string, id: string) {
  return NotificationModel.findOneAndUpdate(
    { _id: id, recipientUserId: userId },
    { $set: { isRead: true, readAt: new Date() } },
    { new: true }
  ).lean();
}

export async function markAllNotificationsRead(userId: string) {
  await NotificationModel.updateMany(
    { recipientUserId: userId, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );
}
