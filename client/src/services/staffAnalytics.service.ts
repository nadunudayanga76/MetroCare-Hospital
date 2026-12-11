import { axiosClient } from '@/api/axiosClient';
import { API_ENDPOINTS } from '@/api/endpoints';
import { ApiSuccessResponse, ListQueryParams } from '@/types/api.types';

export interface EmployeeItem {
  _id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  departmentId: { _id: string; name: string; code: string };
  jobTitle: string;
  employmentType: string;
  hireDate: string;
  status: string;
}

export interface AttendanceItem {
  _id: string;
  employeeId: { _id: string; employeeCode: string; firstName: string; lastName: string; jobTitle: string };
  date: string;
  status: string;
  notes?: string;
}

export interface LeaveItem {
  _id: string;
  employeeId: { _id: string; employeeCode: string; firstName: string; lastName: string };
  leaveType: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  status: string;
}

export interface ReportPayload {
  type: string;
  summary: Record<string, number | string>;
  chart: Array<{ name: string; value: number }>;
  rows: Array<Record<string, unknown>>;
}

export const staffAnalyticsService = {
  async listEmployees(params?: ListQueryParams) {
    const res = await axiosClient.get<ApiSuccessResponse<EmployeeItem[]>>(API_ENDPOINTS.EMPLOYEES, {
      params
    });
    return { data: res.data.data, pagination: res.data.pagination! };
  },
  async createEmployee(payload: Record<string, unknown>) {
    const res = await axiosClient.post(API_ENDPOINTS.EMPLOYEES, payload);
    return res.data.data;
  },
  async listAttendance(params?: ListQueryParams) {
    const res = await axiosClient.get<ApiSuccessResponse<AttendanceItem[]>>(
      API_ENDPOINTS.ATTENDANCE,
      { params }
    );
    return { data: res.data.data, pagination: res.data.pagination! };
  },
  async recordAttendance(payload: Record<string, unknown>) {
    const res = await axiosClient.post(API_ENDPOINTS.ATTENDANCE, payload);
    return res.data.data;
  },
  async listLeaves(params?: ListQueryParams) {
    const res = await axiosClient.get<ApiSuccessResponse<LeaveItem[]>>(API_ENDPOINTS.LEAVES, {
      params
    });
    return { data: res.data.data, pagination: res.data.pagination! };
  },
  async requestLeave(payload: Record<string, unknown>) {
    const res = await axiosClient.post(API_ENDPOINTS.LEAVES, payload);
    return res.data.data;
  },
  async reviewLeave(id: string, status: 'Approved' | 'Rejected', reviewComment?: string) {
    const res = await axiosClient.patch(`${API_ENDPOINTS.LEAVES}/${id}/review`, {
      status,
      reviewComment
    });
    return res.data.data;
  },

  async getDashboardSummary() {
    const res = await axiosClient.get<ApiSuccessResponse<Record<string, unknown>>>(
      API_ENDPOINTS.DASHBOARDS
    );
    return res.data.data;
  },

  async getReport(type: string, params?: { fromDate?: string; toDate?: string }) {
    const res = await axiosClient.get<ApiSuccessResponse<ReportPayload>>(
      API_ENDPOINTS.REPORTS(type),
      { params }
    );
    return res.data.data;
  },

  async downloadReportCsv(type: string, params?: { fromDate?: string; toDate?: string }) {
    const res = await axiosClient.get(`${API_ENDPOINTS.REPORTS(type)}/export`, {
      params,
      responseType: 'blob'
    });
    const url = window.URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hms-${type}-report.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  }
};
