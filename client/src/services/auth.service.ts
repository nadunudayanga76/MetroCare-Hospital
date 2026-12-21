import { axiosClient, setCsrfToken } from '@/api/axiosClient';
import { API_ENDPOINTS } from '@/api/endpoints';
import { ApiSuccessResponse } from '@/types/api.types';
import { AuthUser } from '@/types/auth.types';

export interface LoginResponseData {
  accessToken: string;
  csrfToken?: string;
  user: AuthUser;
}

export interface RegisterPatientPayload {
  username: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: 'Male' | 'Female' | 'Other';
  bloodGroup?: 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-' | 'Unknown';
  contactNumber: string;
  address?: {
    city?: string;
  };
  emergencyContact: {
    name: string;
    relationship: string;
    phone: string;
  };
}

export const authService = {
  async login(identifier: string, password: string): Promise<LoginResponseData> {
    const res = await axiosClient.post<ApiSuccessResponse<LoginResponseData>>(
      API_ENDPOINTS.AUTH.LOGIN,
      { identifier, password }
    );
    if (res.data.data.csrfToken) setCsrfToken(res.data.data.csrfToken);
    return res.data.data;
  },

  async registerPatient(payload: RegisterPatientPayload): Promise<LoginResponseData> {
    const res = await axiosClient.post<ApiSuccessResponse<LoginResponseData>>(
      API_ENDPOINTS.AUTH.REGISTER_PATIENT,
      payload
    );
    if (res.data.data.csrfToken) setCsrfToken(res.data.data.csrfToken);
    return res.data.data;
  },

  async refresh(): Promise<LoginResponseData> {
    const res = await axiosClient.post<ApiSuccessResponse<LoginResponseData>>(
      API_ENDPOINTS.AUTH.REFRESH
    );
    if (res.data.data.csrfToken) setCsrfToken(res.data.data.csrfToken);
    return res.data.data;
  },

  async logout(): Promise<void> {
    try {
      await axiosClient.post(API_ENDPOINTS.AUTH.LOGOUT);
    } finally {
      setCsrfToken(null);
    }
  },

  async logoutAll(): Promise<void> {
    try {
      await axiosClient.post(API_ENDPOINTS.AUTH.LOGOUT_ALL);
    } finally {
      setCsrfToken(null);
    }
  },

  async getMe(): Promise<AuthUser> {
    const res = await axiosClient.get<ApiSuccessResponse<AuthUser>>(API_ENDPOINTS.AUTH.ME);
    return res.data.data;
  },

  async updateProfile(data: { firstName?: string; lastName?: string; phone?: string }): Promise<AuthUser> {
    const res = await axiosClient.patch<ApiSuccessResponse<AuthUser>>('/auth/profile', data);
    return res.data.data;
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await axiosClient.patch(API_ENDPOINTS.AUTH.CHANGE_PASSWORD, {
      currentPassword,
      newPassword
    });
  },

  async forgotPassword(email: string): Promise<{ devResetToken?: string }> {
    const res = await axiosClient.post<ApiSuccessResponse<{ devResetToken?: string }>>(
      API_ENDPOINTS.AUTH.FORGOT_PASSWORD,
      { email }
    );
    return res.data.data;
  },

  async resetPassword(token: string, newPassword: string): Promise<void> {
    await axiosClient.post(API_ENDPOINTS.AUTH.RESET_PASSWORD, {
      token,
      newPassword
    });
  }
};
