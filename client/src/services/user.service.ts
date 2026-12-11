import { axiosClient } from '@/api/axiosClient';
import { API_ENDPOINTS } from '@/api/endpoints';
import { ApiSuccessResponse, ListQueryParams, PaginationMeta } from '@/types/api.types';
import { PermissionItem, RoleWithPermissions, UserListItem } from '@/types/auth.types';

export interface CreateUserPayload {
  username: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  roleCode: string;
}

export interface UpdateUserPayload {
  firstName?: string;
  lastName?: string;
  phone?: string;
  email?: string;
  roleCode?: string;
}

export const userService = {
  async listUsers(params: ListQueryParams): Promise<{
    data: UserListItem[];
    pagination: PaginationMeta;
  }> {
    const res = await axiosClient.get<ApiSuccessResponse<UserListItem[]>>(API_ENDPOINTS.USERS, {
      params
    });
    return {
      data: res.data.data,
      pagination: res.data.pagination!
    };
  },

  async createUser(payload: CreateUserPayload): Promise<UserListItem> {
    const res = await axiosClient.post<ApiSuccessResponse<UserListItem>>(
      API_ENDPOINTS.USERS,
      payload
    );
    return res.data.data;
  },

  async updateUser(id: string, payload: UpdateUserPayload): Promise<UserListItem> {
    const res = await axiosClient.patch<ApiSuccessResponse<UserListItem>>(
      `${API_ENDPOINTS.USERS}/${id}`,
      payload
    );
    return res.data.data;
  },

  async toggleStatus(id: string, isActive: boolean): Promise<UserListItem> {
    const res = await axiosClient.patch<ApiSuccessResponse<UserListItem>>(
      `${API_ENDPOINTS.USERS}/${id}/status`,
      { isActive }
    );
    return res.data.data;
  },

  async listRoles(): Promise<{
    roles: RoleWithPermissions[];
    allPermissions: PermissionItem[];
  }> {
    const res = await axiosClient.get<
      ApiSuccessResponse<{
        roles: RoleWithPermissions[];
        allPermissions: PermissionItem[];
      }>
    >(API_ENDPOINTS.ROLES);
    return res.data.data;
  },

  async updateRolePermissions(roleId: string, permissionKeys: string[]): Promise<RoleWithPermissions> {
    const res = await axiosClient.patch<ApiSuccessResponse<RoleWithPermissions>>(
      `${API_ENDPOINTS.ROLES}/${roleId}/permissions`,
      { permissionKeys }
    );
    return res.data.data;
  }
};
