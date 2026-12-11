import { Request } from 'express';
import { logger } from '../config/logger';
import { AuditLogModel, AuditStatus } from '../models/AuditLog.model';
import { buildPaginationMeta } from '../utils/apiResponse';
import { parsePagination } from '../utils/pagination';

const REDACTED_KEYS = new Set([
  'password',
  'passwordHash',
  'currentPassword',
  'newPassword',
  'accessToken',
  'refreshToken',
  'resetToken',
  'diagnoses',
  'doctorNotes',
  'examinationNotes',
  'observationNotes'
]);

function redactMetadata(input?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!input) return undefined;
  const output: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (REDACTED_KEYS.has(key)) {
      output[key] = '[REDACTED]';
    } else if (value && typeof value === 'object' && !Array.isArray(value)) {
      output[key] = redactMetadata(value as Record<string, unknown>);
    } else {
      output[key] = value;
    }
  }
  return output;
}

export interface RecordAuditParams {
  actorUserId?: string | null;
  actorRole?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  status?: AuditStatus;
  req?: Request;
  metadata?: Record<string, unknown>;
}

export async function recordAuditLog(params: RecordAuditParams): Promise<void> {
  try {
    await AuditLogModel.create({
      actorUserId: params.actorUserId ?? params.req?.user?.userId ?? null,
      actorRole: params.actorRole ?? params.req?.user?.roleCode,
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId,
      status: params.status ?? 'SUCCESS',
      ipAddress: params.req?.ip,
      userAgent: params.req?.header('user-agent')?.slice(0, 255),
      requestId: params.req?.requestId,
      metadata: redactMetadata(params.metadata)
    });
  } catch (err) {
    logger.error({ err, action: params.action }, 'Failed to write audit log entry');
  }
}

export async function listAuditLogs(query: Record<string, unknown>) {
  const { page, limit, skip, sort, search } = parsePagination(
    query,
    ['createdAt', 'action', 'resourceType', 'status'],
    'createdAt',
    'desc'
  );

  const filter: Record<string, unknown> = {};
  if (typeof query.action === 'string' && query.action) {
    filter.action = query.action;
  }
  if (typeof query.resourceType === 'string' && query.resourceType) {
    filter.resourceType = query.resourceType;
  }
  if (typeof query.status === 'string' && query.status) {
    filter.status = query.status;
  }
  if (typeof query.actorUserId === 'string' && query.actorUserId) {
    filter.actorUserId = query.actorUserId;
  }
  if (typeof query.fromDate === 'string' || typeof query.toDate === 'string') {
    const createdAt: Record<string, Date> = {};
    if (typeof query.fromDate === 'string' && query.fromDate) {
      createdAt.$gte = new Date(query.fromDate);
    }
    if (typeof query.toDate === 'string' && query.toDate) {
      createdAt.$lte = new Date(query.toDate);
    }
    if (Object.keys(createdAt).length > 0) {
      filter.createdAt = createdAt;
    }
  }
  if (search) {
    filter.$or = [
      { action: { $regex: search, $options: 'i' } },
      { resourceType: { $regex: search, $options: 'i' } },
      { resourceId: { $regex: search, $options: 'i' } }
    ];
  }

  const [items, totalItems] = await Promise.all([
    AuditLogModel.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('actorUserId', 'username email firstName lastName')
      .lean(),
    AuditLogModel.countDocuments(filter)
  ]);

  return {
    items,
    pagination: buildPaginationMeta(page, limit, totalItems)
  };
}
