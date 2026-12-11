import { Request } from 'express';
import { ROLE_CODES, RoleCode } from '../constants/roles';
import { PermissionModel } from '../models/Permission.model';
import { RefreshTokenModel } from '../models/RefreshToken.model';
import { RoleModel } from '../models/Role.model';
import { UserModel } from '../models/User.model';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../utils/AppError';
import { buildPaginationMeta } from '../utils/apiResponse';
import { hashPassword } from '../utils/crypto';
import { escapeRegex, parsePagination } from '../utils/pagination';
import { recordAuditLog } from './audit.service';

export async function listUsers(query: Record<string, unknown>) {
  const { page, limit, skip, sort, search } = parsePagination(
    query,
    ['createdAt', 'firstName', 'lastName', 'email', 'username', 'lastLoginAt'],
    'createdAt',
    'desc'
  );

  const filter: Record<string, unknown> = {};

  if (typeof query.isActive === 'string') {
    if (query.isActive === 'true') filter.isActive = true;
    else if (query.isActive === 'false') filter.isActive = false;
  }

  if (typeof query.roleCode === 'string' && query.roleCode) {
    const role = await RoleModel.findOne({ code: query.roleCode }).lean();
    if (role) {
      filter.roleId = role._id;
    } else {
      return { items: [], pagination: buildPaginationMeta(page, limit, 0) };
    }
  }

  if (search) {
    const safe = escapeRegex(search);
    filter.$or = [
      { firstName: { $regex: safe, $options: 'i' } },
      { lastName: { $regex: safe, $options: 'i' } },
      { email: { $regex: safe, $options: 'i' } },
      { username: { $regex: safe, $options: 'i' } }
    ];
  }

  const [items, totalItems] = await Promise.all([
    UserModel.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('roleId', 'name code')
      .lean(),
    UserModel.countDocuments(filter)
  ]);

  return {
    items,
    pagination: buildPaginationMeta(page, limit, totalItems)
  };
}

export async function getUserById(id: string) {
  const user = await UserModel.findById(id)
    .populate({
      path: 'roleId',
      populate: { path: 'permissions', select: 'key module description' }
    })
    .lean();

  if (!user) {
    throw new NotFoundError('User not found');
  }
  return user;
}

export async function createUser(
  input: {
    username: string;
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone?: string;
    roleCode: string;
    departmentId?: string;
  },
  req: Request
) {
  const role = await RoleModel.findOne({ code: input.roleCode as RoleCode });
  if (!role) {
    throw new BadRequestError(`Invalid role code '${input.roleCode}'`);
  }

  const normalizedEmail = input.email.trim().toLowerCase();
  const normalizedUsername = input.username.trim().toLowerCase();

  const existing = await UserModel.findOne({
    $or: [{ email: normalizedEmail }, { username: normalizedUsername }]
  }).lean();

  if (existing) {
    throw new ConflictError('A user with this email or username already exists');
  }

  const passwordHash = await hashPassword(input.password);
  const created = await UserModel.create({
    username: normalizedUsername,
    email: normalizedEmail,
    passwordHash,
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    phone: input.phone?.trim(),
    roleId: role._id,
    departmentId: input.departmentId,
    isActive: true
  });

  await recordAuditLog({
    req,
    action: 'USER_CREATED',
    resourceType: 'User',
    resourceId: String(created._id),
    status: 'SUCCESS',
    metadata: { roleCode: role.code, username: created.username }
  });

  return UserModel.findById(created._id).populate('roleId', 'name code').lean();
}

export async function updateUser(
  id: string,
  input: {
    firstName?: string;
    lastName?: string;
    phone?: string;
    email?: string;
    roleCode?: string;
    departmentId?: string | null;
  },
  req: Request
) {
  const user = await UserModel.findById(id).populate('roleId', 'code name');
  if (!user) {
    throw new NotFoundError('User not found');
  }

  const currentRoleCode = (user.roleId as unknown as { code: RoleCode }).code;

  if (input.roleCode && input.roleCode !== currentRoleCode) {
    // Strictly prevent self-role modification
    if (req.user?.userId === id) {
      throw new ForbiddenError('Users cannot modify their own role or permissions');
    }

    // Prevent removing the last active Administrator
    if (currentRoleCode === ROLE_CODES.ADMIN) {
      const adminRole = await RoleModel.findOne({ code: ROLE_CODES.ADMIN }).lean();
      if (adminRole) {
        const activeAdmins = await UserModel.countDocuments({
          roleId: adminRole._id,
          isActive: true,
          _id: { $ne: user._id }
        });
        if (activeAdmins === 0) {
          throw new BadRequestError('Cannot change the role of the last active Administrator');
        }
      }
    }

    const nextRole = await RoleModel.findOne({ code: input.roleCode as RoleCode });
    if (!nextRole) {
      throw new BadRequestError(`Invalid role code '${input.roleCode}'`);
    }
    user.roleId = nextRole._id;
    user.tokenVersion += 1; // Force refresh/re-evaluation of permissions
  }

  if (input.firstName !== undefined) user.firstName = input.firstName.trim();
  if (input.lastName !== undefined) user.lastName = input.lastName.trim();
  if (input.phone !== undefined) user.phone = input.phone.trim();
  if (input.email !== undefined) user.email = input.email.trim().toLowerCase();
  if (input.departmentId !== undefined) {
    user.departmentId = input.departmentId ? (input.departmentId as never) : undefined;
  }

  await user.save();

  await recordAuditLog({
    req,
    action: input.roleCode && input.roleCode !== currentRoleCode ? 'USER_ROLE_CHANGED' : 'USER_UPDATED',
    resourceType: 'User',
    resourceId: String(user._id),
    status: 'SUCCESS',
    metadata: {
      updatedFields: Object.keys(input),
      ...(input.roleCode ? { previousRole: currentRoleCode, newRole: input.roleCode } : {})
    }
  });

  return UserModel.findById(user._id).populate('roleId', 'name code').lean();
}

export async function toggleUserStatus(id: string, isActive: boolean, req: Request) {
  if (req.user?.userId === id && !isActive) {
    throw new ForbiddenError('You cannot deactivate your own account');
  }

  const user = await UserModel.findById(id).populate('roleId', 'code name');
  if (!user) {
    throw new NotFoundError('User not found');
  }

  const roleCode = (user.roleId as unknown as { code: RoleCode }).code;
  if (!isActive && roleCode === ROLE_CODES.ADMIN) {
    const adminRole = await RoleModel.findOne({ code: ROLE_CODES.ADMIN }).lean();
    if (adminRole) {
      const otherActiveAdmins = await UserModel.countDocuments({
        roleId: adminRole._id,
        isActive: true,
        _id: { $ne: user._id }
      });
      if (otherActiveAdmins === 0) {
        throw new BadRequestError('Cannot deactivate the last active Administrator account');
      }
    }
  }

  user.isActive = isActive;
  if (!isActive) {
    user.tokenVersion += 1;
    await RefreshTokenModel.updateMany(
      { userId: user._id, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
  } else {
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
  }

  await user.save();

  await recordAuditLog({
    req,
    action: 'USER_STATUS_CHANGED',
    resourceType: 'User',
    resourceId: String(user._id),
    status: 'SUCCESS',
    metadata: { isActive }
  });

  return UserModel.findById(user._id).populate('roleId', 'name code').lean();
}

export async function listRolesWithPermissions() {
  const [roles, allPermissions] = await Promise.all([
    RoleModel.find().populate('permissions', 'key module description').sort({ name: 1 }).lean(),
    PermissionModel.find().sort({ module: 1, key: 1 }).lean()
  ]);
  return { roles, allPermissions };
}

export async function updateRolePermissions(
  roleId: string,
  permissionKeys: string[],
  req: Request
) {
  const role = await RoleModel.findById(roleId);
  if (!role) {
    throw new NotFoundError('Role not found');
  }

  const permissions = await PermissionModel.find({ key: { $in: permissionKeys } }).lean();
  if (permissions.length === 0) {
    throw new BadRequestError('No valid permission keys provided');
  }

  // Safeguard: Administrator must always retain roles:manage and users:read
  if (role.code === ROLE_CODES.ADMIN) {
    const keySet = new Set(permissions.map((p) => p.key));
    if (!keySet.has('roles:manage') || !keySet.has('users:read')) {
      throw new BadRequestError(
        'Administrator role must retain core governance permissions (roles:manage, users:read)'
      );
    }
  }

  role.permissions = permissions.map((p) => p._id);
  await role.save();

  await recordAuditLog({
    req,
    action: 'ROLE_PERMISSIONS_UPDATED',
    resourceType: 'Role',
    resourceId: String(role._id),
    status: 'SUCCESS',
    metadata: { roleCode: role.code, permissionCount: permissions.length }
  });

  return RoleModel.findById(role._id)
    .populate('permissions', 'key module description')
    .lean();
}
