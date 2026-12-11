import crypto from 'crypto';
import { Request } from 'express';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { ERROR_CODES } from '../constants/errorCodes';
import { PermissionKey } from '../constants/permissions';
import { RoleCode } from '../constants/roles';
import { IPermission } from '../models/Permission.model';
import { RefreshTokenModel } from '../models/RefreshToken.model';
import { IRole } from '../models/Role.model';
import { UserModel } from '../models/User.model';
import { AuthenticatedUser } from '../types/api.types';
import { AppError, BadRequestError, UnauthorizedError } from '../utils/AppError';
import {
  comparePassword,
  generateSecureRandomToken,
  hashPassword,
  sha256,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken
} from '../utils/crypto';
import { recordAuditLog } from './audit.service';

interface PopulatedRole extends Omit<IRole, 'permissions'> {
  permissions: IPermission[];
}

function parseRefreshExpiryDate(): Date {
  // Default 7 days if non-standard string
  const raw = env.JWT_REFRESH_EXPIRES_IN;
  const match = raw.match(/^(\d+)([dhm])$/);
  let ms = 7 * 24 * 60 * 60 * 1000;
  if (match) {
    const val = Number(match[1]);
    const unit = match[2];
    if (unit === 'd') ms = val * 24 * 60 * 60 * 1000;
    else if (unit === 'h') ms = val * 60 * 60 * 1000;
    else if (unit === 'm') ms = val * 60 * 1000;
  }
  return new Date(Date.now() + ms);
}

function toAuthenticatedUser(user: {
  _id: unknown;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  departmentId?: unknown;
  tokenVersion: number;
  roleId: unknown;
}): AuthenticatedUser {
  const role = user.roleId as unknown as PopulatedRole;
  const permissions: PermissionKey[] = (role.permissions || []).map(
    (p) => p.key as PermissionKey
  );

  return {
    userId: String(user._id),
    username: user.username,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    roleCode: role.code as RoleCode,
    roleName: role.name,
    roleId: String(role._id),
    permissions,
    departmentId: user.departmentId ? String(user.departmentId) : undefined,
    tokenVersion: user.tokenVersion
  };
}

export async function loginUser(
  identifier: string,
  password: string,
  req: Request
): Promise<{
  accessToken: string;
  refreshToken: string;
  csrfToken: string;
  user: AuthenticatedUser;
}> {
  const normalized = identifier.trim().toLowerCase();

  const user = await UserModel.findOne({
    $or: [{ email: normalized }, { username: normalized }]
  })
    .select('+passwordHash')
    .populate({
      path: 'roleId',
      populate: { path: 'permissions' }
    });

  if (!user) {
    await recordAuditLog({
      req,
      action: 'AUTH_LOGIN_FAILED',
      resourceType: 'User',
      status: 'FAILURE',
      metadata: { identifier: normalized, reason: 'USER_NOT_FOUND' }
    });
    throw new UnauthorizedError('Invalid username/email or password');
  }

  if (!user.isActive) {
    await recordAuditLog({
      req,
      actorUserId: String(user._id),
      action: 'AUTH_LOGIN_FAILED',
      resourceType: 'User',
      resourceId: String(user._id),
      status: 'DENIED',
      metadata: { reason: 'ACCOUNT_INACTIVE' }
    });
    throw new UnauthorizedError(
      'Your account is deactivated. Please contact an administrator.',
      ERROR_CODES.ACCOUNT_INACTIVE
    );
  }

  if (user.lockUntil && user.lockUntil.getTime() > Date.now()) {
    const minutesRemaining = Math.ceil((user.lockUntil.getTime() - Date.now()) / 60000);
    await recordAuditLog({
      req,
      actorUserId: String(user._id),
      action: 'AUTH_LOGIN_FAILED',
      resourceType: 'User',
      resourceId: String(user._id),
      status: 'DENIED',
      metadata: { reason: 'ACCOUNT_LOCKED' }
    });
    throw new AppError(
      423,
      ERROR_CODES.ACCOUNT_LOCKED,
      `Account temporarily locked due to repeated failed attempts. Try again in ${minutesRemaining} minute(s).`
    );
  }

  const passwordValid = await comparePassword(password, user.passwordHash);
  if (!passwordValid) {
    user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;

    if (user.failedLoginAttempts >= env.LOGIN_MAX_FAILED_ATTEMPTS) {
      user.lockUntil = new Date(Date.now() + env.LOGIN_LOCKOUT_MINUTES * 60 * 1000);
      await user.save();
      await recordAuditLog({
        req,
        actorUserId: String(user._id),
        action: 'AUTH_ACCOUNT_LOCKED',
        resourceType: 'User',
        resourceId: String(user._id),
        status: 'FAILURE',
        metadata: { failedLoginAttempts: user.failedLoginAttempts }
      });
      throw new AppError(
        423,
        ERROR_CODES.ACCOUNT_LOCKED,
        `Account locked for ${env.LOGIN_LOCKOUT_MINUTES} minutes after too many failed attempts.`
      );
    }

    await user.save();
    await recordAuditLog({
      req,
      actorUserId: String(user._id),
      action: 'AUTH_LOGIN_FAILED',
      resourceType: 'User',
      resourceId: String(user._id),
      status: 'FAILURE',
      metadata: { failedLoginAttempts: user.failedLoginAttempts }
    });
    throw new UnauthorizedError('Invalid username/email or password');
  }

  // Reset failed attempts & record login metadata
  const now = new Date();
  user.failedLoginAttempts = 0;
  user.lockUntil = null;
  user.lastLoginAt = now;
  user.lastLoginIp = req.ip || null;
  user.lastActivityAt = now;
  await user.save();

  const authUser = toAuthenticatedUser(user);
  const accessToken = signAccessToken({
    sub: authUser.userId,
    role: authUser.roleCode,
    tv: authUser.tokenVersion
  });

  const familyId = crypto.randomUUID();
  const jti = crypto.randomUUID();
  const refreshToken = signRefreshToken({
    sub: authUser.userId,
    fid: familyId,
    jti
  });

  await RefreshTokenModel.create({
    userId: user._id,
    tokenHash: sha256(refreshToken),
    familyId,
    expiresAt: parseRefreshExpiryDate(),
    ipAddress: req.ip,
    userAgent: req.header('user-agent')?.slice(0, 255)
  });

  const csrfToken = generateSecureRandomToken(24);

  await recordAuditLog({
    req,
    actorUserId: authUser.userId,
    actorRole: authUser.roleCode,
    action: 'AUTH_LOGIN_SUCCESS',
    resourceType: 'User',
    resourceId: authUser.userId,
    status: 'SUCCESS'
  });

  return { accessToken, refreshToken, csrfToken, user: authUser };
}

export async function rotateRefreshToken(
  rawRefreshToken: string,
  req: Request
): Promise<{
  accessToken: string;
  refreshToken: string;
  csrfToken: string;
  user: AuthenticatedUser;
}> {
  let payload;
  try {
    payload = verifyRefreshToken(rawRefreshToken);
  } catch {
    throw new UnauthorizedError('Invalid or expired refresh token', ERROR_CODES.TOKEN_INVALID);
  }

  const incomingHash = sha256(rawRefreshToken);
  const storedToken = await RefreshTokenModel.findOne({ tokenHash: incomingHash });

  if (!storedToken) {
    // Possible replay of an unrecognized token in an existing family
    await RefreshTokenModel.updateMany(
      { familyId: payload.fid, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    await recordAuditLog({
      req,
      actorUserId: payload.sub,
      action: 'AUTH_TOKEN_REUSE_DETECTED',
      resourceType: 'RefreshToken',
      resourceId: payload.fid,
      status: 'DENIED'
    });
    throw new UnauthorizedError('Refresh token reuse detected. Please sign in again.');
  }

  if (storedToken.revokedAt) {
    // Token reuse attack detected — revoke the entire token family immediately
    await RefreshTokenModel.updateMany(
      { familyId: storedToken.familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    await recordAuditLog({
      req,
      actorUserId: String(storedToken.userId),
      action: 'AUTH_TOKEN_REUSE_DETECTED',
      resourceType: 'RefreshToken',
      resourceId: storedToken.familyId,
      status: 'DENIED'
    });
    throw new UnauthorizedError('Session invalidated due to token reuse. Please sign in again.');
  }

  if (storedToken.expiresAt.getTime() <= Date.now()) {
    throw new UnauthorizedError('Refresh token has expired', ERROR_CODES.TOKEN_EXPIRED);
  }

  const user = await UserModel.findById(storedToken.userId).populate({
    path: 'roleId',
    populate: { path: 'permissions' }
  });

  if (!user || !user.isActive) {
    throw new UnauthorizedError('Account is inactive or no longer exists');
  }

  // Server-side idle timeout enforcement on refresh
  if (user.lastActivityAt) {
    const idleMs = Date.now() - user.lastActivityAt.getTime();
    if (idleMs > env.SESSION_IDLE_TIMEOUT_MINUTES * 60 * 1000) {
      storedToken.revokedAt = new Date();
      await storedToken.save();
      throw new UnauthorizedError(
        'Session timed out due to inactivity. Please sign in again.',
        ERROR_CODES.SESSION_TIMEOUT
      );
    }
  }

  const authUser = toAuthenticatedUser(user);
  const newAccessToken = signAccessToken({
    sub: authUser.userId,
    role: authUser.roleCode,
    tv: authUser.tokenVersion
  });

  const newRefreshToken = signRefreshToken({
    sub: authUser.userId,
    fid: storedToken.familyId,
    jti: crypto.randomUUID()
  });
  const newHash = sha256(newRefreshToken);

  storedToken.revokedAt = new Date();
  storedToken.replacedByTokenHash = newHash;
  await storedToken.save();

  await RefreshTokenModel.create({
    userId: user._id,
    tokenHash: newHash,
    familyId: storedToken.familyId,
    expiresAt: parseRefreshExpiryDate(),
    ipAddress: req.ip,
    userAgent: req.header('user-agent')?.slice(0, 255)
  });

  user.lastActivityAt = new Date();
  await user.save();

  return {
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
    csrfToken: generateSecureRandomToken(24),
    user: authUser
  };
}

export async function logoutSession(
  rawRefreshToken: string | undefined,
  req: Request
): Promise<void> {
  if (rawRefreshToken) {
    const tokenHash = sha256(rawRefreshToken);
    const stored = await RefreshTokenModel.findOne({ tokenHash });
    if (stored) {
      await RefreshTokenModel.updateMany(
        { familyId: stored.familyId, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
    }
  }

  await recordAuditLog({
    req,
    action: 'AUTH_LOGOUT',
    resourceType: 'User',
    resourceId: req.user?.userId,
    status: 'SUCCESS'
  });
}

export async function logoutAllSessions(userId: string, req: Request): Promise<void> {
  await Promise.all([
    UserModel.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } }),
    RefreshTokenModel.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: new Date() } })
  ]);

  await recordAuditLog({
    req,
    actorUserId: userId,
    action: 'AUTH_LOGOUT_ALL',
    resourceType: 'User',
    resourceId: userId,
    status: 'SUCCESS'
  });
}

export async function changeOwnPassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
  req: Request
): Promise<void> {
  if (currentPassword === newPassword) {
    throw new BadRequestError('New password must be different from your current password');
  }

  const user = await UserModel.findById(userId).select('+passwordHash');
  if (!user) {
    throw new UnauthorizedError('User not found');
  }

  const isValid = await comparePassword(currentPassword, user.passwordHash);
  if (!isValid) {
    throw new BadRequestError('Current password is incorrect');
  }

  user.passwordHash = await hashPassword(newPassword);
  user.passwordChangedAt = new Date();
  user.tokenVersion += 1;
  await user.save();

  await RefreshTokenModel.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );

  await recordAuditLog({
    req,
    actorUserId: userId,
    action: 'AUTH_PASSWORD_CHANGED',
    resourceType: 'User',
    resourceId: userId,
    status: 'SUCCESS'
  });
}

export async function initiateForgotPassword(
  email: string,
  req: Request
): Promise<{ devResetToken?: string }> {
  const normalized = email.trim().toLowerCase();
  const user = await UserModel.findOne({ email: normalized, isActive: true });

  if (!user) {
    // Never reveal account existence
    return {};
  }

  const rawResetToken = generateSecureRandomToken(32);
  user.passwordResetTokenHash = sha256(rawResetToken);
  user.passwordResetExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
  await user.save();

  await recordAuditLog({
    req,
    actorUserId: String(user._id),
    action: 'AUTH_PASSWORD_RESET_REQUESTED',
    resourceType: 'User',
    resourceId: String(user._id),
    status: 'SUCCESS'
  });

  if (env.MAIL_PROVIDER === 'console') {
    logger.info(
      { email: user.email, expiresAt: user.passwordResetExpiresAt },
      'Password reset token generated (configure SMTP MAIL_PROVIDER in production to email user)'
    );
  }

  // Expose token only in test/development environments for integration testing
  return env.NODE_ENV === 'production' ? {} : { devResetToken: rawResetToken };
}

export async function completePasswordReset(
  rawToken: string,
  newPassword: string,
  req: Request
): Promise<void> {
  const tokenHash = sha256(rawToken);
  const user = await UserModel.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpiresAt: { $gt: new Date() },
    isActive: true
  }).select('+passwordResetTokenHash +passwordResetExpiresAt');

  if (!user) {
    throw new BadRequestError('Password reset token is invalid or has expired');
  }

  user.passwordHash = await hashPassword(newPassword);
  user.passwordChangedAt = new Date();
  user.passwordResetTokenHash = null;
  user.passwordResetExpiresAt = null;
  user.failedLoginAttempts = 0;
  user.lockUntil = null;
  user.tokenVersion += 1;
  await user.save();

  await RefreshTokenModel.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );

  await recordAuditLog({
    req,
    actorUserId: String(user._id),
    action: 'AUTH_PASSWORD_RESET_COMPLETED',
    resourceType: 'User',
    resourceId: String(user._id),
    status: 'SUCCESS'
  });
}

export async function updateOwnProfile(
  userId: string,
  data: { firstName?: string; lastName?: string; phone?: string },
  req: Request
) {
  const user = await UserModel.findByIdAndUpdate(
    userId,
    {
      $set: {
        ...(data.firstName !== undefined ? { firstName: data.firstName } : {}),
        ...(data.lastName !== undefined ? { lastName: data.lastName } : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {})
      }
    },
    { new: true }
  ).populate({
    path: 'roleId',
    populate: { path: 'permissions' }
  });

  if (!user) {
    throw new UnauthorizedError('User not found');
  }

  await recordAuditLog({
    req,
    actorUserId: userId,
    action: 'PROFILE_UPDATED',
    resourceType: 'User',
    resourceId: userId,
    status: 'SUCCESS',
    metadata: { updatedFields: Object.keys(data) }
  });

  return toAuthenticatedUser(user);
}
