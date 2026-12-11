import { axiosClient } from '@/api/axiosClient';
import { API_ENDPOINTS } from '@/api/endpoints';
import { ApiSuccessResponse } from '@/types/api.types';
import { AuthUser } from '@/types/auth.types';

export interface LoginResponseData {
  accessToken: string;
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
    return res.data.data;
  },

  async registerPatient(payload: RegisterPatientPayload): Promise<LoginResponseData> {
    const res = await axiosClient.post<ApiSuccessResponse<LoginResponseData>>(
      API_ENDPOINTS.AUTH.REGISTER_PATIENT,
      payload
    );
    return res.data.data;
  },

  async refresh(): Promise<LoginResponseData> {
    const res = await axiosClient.post<ApiSuccessResponse<LoginResponseData>>(
      API_ENDPOINTS.AUTH.REFRESH
    );
    return res.data.data;
  },

  async logout(): Promise<void> {
    await axiosClient.post(API_ENDPOINTS.AUTH.LOGOUT);
  },

  async logoutAll(): Promise<void> {
    await axiosClient.post(API_ENDPOINTS.AUTH.LOGOUT_ALL);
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
