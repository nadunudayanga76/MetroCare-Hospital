import mongoose, { Document, Schema, Types } from 'mongoose';

export type NotificationType =
  | 'APPOINTMENT_CONFIRMED'
  | 'APPOINTMENT_CANCELLED'
  | 'LAB_RESULT_READY'
  | 'PHARMACY_LOW_STOCK'
  | 'PHARMACY_EXPIRY_ALERT'
  | 'PAYMENT_RECORDED'
  | 'LEAVE_STATUS'
  | 'SYSTEM';

export interface INotification extends Document {
  recipientUserId: Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  resourceType?: string;
  resourceId?: Types.ObjectId;
  isRead: boolean;
  readAt?: Date | null;
  createdAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    recipientUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: [
        'APPOINTMENT_CONFIRMED',
        'APPOINTMENT_CANCELLED',
        'LAB_RESULT_READY',
        'PHARMACY_LOW_STOCK',
        'PHARMACY_EXPIRY_ALERT',
        'PAYMENT_RECORDED',
        'LEAVE_STATUS',
        'SYSTEM'
      ],
      required: true
    },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    message: { type: String, required: true, trim: true, maxlength: 500 },
    resourceType: { type: String, trim: true },
    resourceId: { type: Schema.Types.ObjectId },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date, default: null }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

notificationSchema.index({ recipientUserId: 1, isRead: 1, createdAt: -1 });

export const NotificationModel = mongoose.model<INotification>('Notification', notificationSchema);
