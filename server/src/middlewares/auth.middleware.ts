import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { ERROR_CODES } from '../constants/errorCodes';
import { PermissionKey } from '../constants/permissions';
import { RoleCode } from '../constants/roles';
import { DoctorModel } from '../models/Doctor.model';
import { PatientModel } from '../models/Patient.model';
import { IPermission } from '../models/Permission.model';
import { IRole } from '../models/Role.model';
import { UserModel } from '../models/User.model';
import { UnauthorizedError } from '../utils/AppError';
import { verifyAccessToken } from '../utils/crypto';

interface PopulatedRole extends Omit<IRole, 'permissions'> {
  permissions: IPermission[];
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.header('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('Missing or malformed Authorization header');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new UnauthorizedError('Access token is required');
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch (err) {
      const isExpired = err instanceof Error && err.name === 'TokenExpiredError';
      throw new UnauthorizedError(
        isExpired ? 'Access token has expired' : 'Invalid access token',
        isExpired ? ERROR_CODES.TOKEN_EXPIRED : ERROR_CODES.TOKEN_INVALID
      );
    }

    const user = await UserModel.findById(payload.sub)
      .populate({
        path: 'roleId',
        populate: { path: 'permissions' }
      })
      .lean();

    if (!user) {
      throw new UnauthorizedError('User account no longer exists');
    }

    if (!user.isActive) {
      throw new UnauthorizedError(
        'Your account has been deactivated. Contact an administrator.',
        ERROR_CODES.ACCOUNT_INACTIVE
      );
    }

    if (user.tokenVersion !== payload.tv) {
      throw new UnauthorizedError('Session has been revoked. Please sign in again.');
    }

    // Server-side idle session timeout check
    if (user.lastActivityAt) {
      const idleMs = Date.now() - new Date(user.lastActivityAt).getTime();
      const maxIdleMs = env.SESSION_IDLE_TIMEOUT_MINUTES * 60 * 1000;
      if (idleMs > maxIdleMs) {
        throw new UnauthorizedError(
          'Session timed out due to inactivity. Please sign in again.',
          ERROR_CODES.SESSION_TIMEOUT
        );
      }
    }

    const role = user.roleId as unknown as PopulatedRole | null;
    if (!role || !role.code) {
      throw new UnauthorizedError('User role configuration is invalid');
    }

    const permissions: PermissionKey[] = (role.permissions || []).map(
      (p) => p.key as PermissionKey
    );

    const doctorProfile =
      role.code === 'DOCTOR'
        ? await DoctorModel.findOne({ userId: user._id }).select('_id').lean()
        : null;

    const patientProfile =
      role.code === 'PATIENT'
        ? await PatientModel.findOne({ userId: user._id, isDeleted: false })
            .select('_id patientId')
            .lean()
        : null;

    req.user = {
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
      doctorId: doctorProfile ? String(doctorProfile._id) : undefined,
      patientId: patientProfile ? String(patientProfile._id) : undefined,
      patientCode: patientProfile?.patientId,
      tokenVersion: user.tokenVersion
    };

    // Update lastActivityAt asynchronously without blocking request latency
    void UserModel.updateOne({ _id: user._id }, { $set: { lastActivityAt: new Date() } })
      .exec()
      .catch(() => undefined);

    next();
  } catch (error) {
    next(error);
  }
}
