import { RoleCode } from '@/constants/roles';

export interface AuthUser {
  userId: string;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  roleCode: RoleCode;
  roleName: string;
  roleId: string;
  permissions: string[];
  departmentId?: string;
  doctorId?: string;
  patientId?: string;
  patientCode?: string;
  employeeId?: string;
}

export interface UserListItem {
  _id: string;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  roleId: {
    _id: string;
    name: string;
    code: RoleCode;
  };
  isActive: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
}

export interface PermissionItem {
  _id: string;
  key: string;
  module: string;
  description: string;
}

export interface RoleWithPermissions {
  _id: string;
  name: string;
  code: RoleCode;
  description: string;
  permissions: PermissionItem[];
}
