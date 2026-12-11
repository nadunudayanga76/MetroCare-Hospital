import { RoleCode } from '../constants/roles';
import { PermissionKey } from '../constants/permissions';

export interface AuthenticatedUser {
  userId: string;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  roleCode: RoleCode;
  roleName: string;
  roleId: string;
  permissions: PermissionKey[];
  departmentId?: string;
  doctorId?: string;
  patientId?: string;
  patientCode?: string;
  employeeId?: string;
  tokenVersion: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface ApiSuccessResponse<T> {
  success: true;
  message: string;
  data: T;
  pagination?: PaginationMeta;
  meta: {
    requestId: string;
  };
}

export interface ApiErrorDetail {
  field?: string;
  message: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
  };
  meta: {
    requestId: string;
    timestamp: string;
  };
}
