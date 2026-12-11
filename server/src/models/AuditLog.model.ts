import mongoose, { Document, Schema, Types } from 'mongoose';

export type AuditStatus = 'SUCCESS' | 'FAILURE' | 'DENIED';

export interface IAuditLog extends Document {
  actorUserId?: Types.ObjectId | null;
  actorRole?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  status: AuditStatus;
  ipAddress?: string;
  userAgent?: string;
  requestId?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    actorUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    actorRole: { type: String, trim: true },
    action: { type: String, required: true, index: true, trim: true },
    resourceType: { type: String, required: true, index: true, trim: true },
    resourceId: { type: String, trim: true },
    status: {
      type: String,
      enum: ['SUCCESS', 'FAILURE', 'DENIED'],
      default: 'SUCCESS',
      index: true
    },
    ipAddress: { type: String },
    userAgent: { type: String },
    requestId: { type: String },
    metadata: { type: Schema.Types.Mixed }
  },
  {
    timestamps: { createdAt: true, updatedAt: false }
  }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ actorUserId: 1, createdAt: -1 });
auditLogSchema.index({ resourceType: 1, resourceId: 1, createdAt: -1 });

export const AuditLogModel = mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
