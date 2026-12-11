import { axiosClient } from '@/api/axiosClient';
import { API_ENDPOINTS } from '@/api/endpoints';
import { ApiSuccessResponse, ListQueryParams } from '@/types/api.types';

export interface MedicalRecordItem {
  _id: string;
  recordNumber: string;
  patientId: { _id: string; patientId: string; firstName: string; lastName: string };
  doctorId: { _id: string; userId: { firstName: string; lastName: string } };
  visitDate: string;
  chiefComplaint: string;
  vitals?: {
    bloodPressure?: string;
    heartRate?: number;
    temperatureC?: number;
    spo2?: number;
  };
  diagnoses: Array<{ code?: string; description: string; type: 'Primary' | 'Secondary' }>;
  treatmentPlan?: string;
  doctorNotes?: string;
  version: number;
  amendments: Array<{
    version: number;
    amendedBy?: { firstName: string; lastName: string };
    amendedAt: string;
    reason: string;
    changesSummary: string;
  }>;
}

export interface NursingNoteItem {
  _id: string;
  patientId: { _id: string; patientId: string; firstName: string; lastName: string };
  nurseUserId: { firstName: string; lastName: string };
  recordedAt: string;
  vitals?: { bloodPressure?: string; heartRate?: number; temperatureC?: number; spo2?: number };
  observationNotes: string;
  careActions?: string;
}

export interface PrescriptionItemRow {
  _id: string;
  prescriptionNumber: string;
  patientId: { _id: string; patientId: string; firstName: string; lastName: string };
  doctorId: { _id: string; userId: { firstName: string; lastName: string } };
  medicalRecordId: { _id: string; recordNumber: string };
  items: Array<{
    medicineId?: string;
    medicineNameSnapshot: string;
    dosage: string;
    frequency: string;
    durationDays: number;
    quantityPrescribed: number;
    quantityDispensed: number;
    instructions?: string;
  }>;
  status: string;
  createdAt: string;
}

export interface LabTestItem {
  _id: string;
  testCode: string;
  name: string;
  category: string;
  specimenType: string;
  price: number;
  turnaroundHours: number;
  isActive: boolean;
}

export interface LabRequestItem {
  _id: string;
  requestNumber: string;
  patientId: { _id: string; patientId: string; firstName: string; lastName: string };
  doctorId: { _id: string; userId: { firstName: string; lastName: string } };
  testId: { _id: string; testCode: string; name: string; category: string; price: number };
  priority: 'Routine' | 'Urgent' | 'STAT';
  status: string;
  sampleId?: string;
  clinicalNotes?: string;
  createdAt: string;
  result?: {
    _id: string;
    parameters: Array<{
      parameterName: string;
      value: string;
      unit?: string;
      referenceRange?: string;
      flag: 'Normal' | 'Low' | 'High' | 'Critical';
    }>;
    interpretation?: string;
    isVerified: boolean;
    enteredBy?: { firstName: string; lastName: string };
    verifiedBy?: { firstName: string; lastName: string };
    verifiedAt?: string;
  } | null;
}

export interface NotificationItem {
  _id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export const clinicalService = {
  // EMR
  async listMedicalRecords(params?: ListQueryParams) {
    const res = await axiosClient.get<ApiSuccessResponse<MedicalRecordItem[]>>(
      API_ENDPOINTS.MEDICAL_RECORDS,
      { params }
    );
    return { data: res.data.data, pagination: res.data.pagination! };
  },
  async createMedicalRecord(payload: Record<string, unknown>) {
    const res = await axiosClient.post<ApiSuccessResponse<MedicalRecordItem>>(
      API_ENDPOINTS.MEDICAL_RECORDS,
      payload
    );
    return res.data.data;
  },
  async amendMedicalRecord(id: string, payload: Record<string, unknown>) {
    const res = await axiosClient.post<ApiSuccessResponse<MedicalRecordItem>>(
      `${API_ENDPOINTS.MEDICAL_RECORDS}/${id}/amend`,
      payload
    );
    return res.data.data;
  },

  // Nursing Notes
  async listNursingNotes(params?: ListQueryParams) {
    const res = await axiosClient.get<ApiSuccessResponse<NursingNoteItem[]>>(
      API_ENDPOINTS.NURSING_NOTES,
      { params }
    );
    return { data: res.data.data, pagination: res.data.pagination! };
  },
  async createNursingNote(payload: Record<string, unknown>) {
    const res = await axiosClient.post(API_ENDPOINTS.NURSING_NOTES, payload);
    return res.data.data;
  },

  // Prescriptions
  async listPrescriptions(params?: ListQueryParams) {
    const res = await axiosClient.get<ApiSuccessResponse<PrescriptionItemRow[]>>(
      API_ENDPOINTS.PRESCRIPTIONS,
      { params }
    );
    return { data: res.data.data, pagination: res.data.pagination! };
  },
  async createPrescription(payload: Record<string, unknown>) {
    const res = await axiosClient.post(API_ENDPOINTS.PRESCRIPTIONS, payload);
    return res.data.data;
  },

  // Laboratory
  async listLabTests(params?: ListQueryParams) {
    const res = await axiosClient.get<ApiSuccessResponse<LabTestItem[]>>(API_ENDPOINTS.LAB_TESTS, {
      params
    });
    return { data: res.data.data, pagination: res.data.pagination! };
  },
  async createLabTest(payload: Record<string, unknown>) {
    const res = await axiosClient.post(API_ENDPOINTS.LAB_TESTS, payload);
    return res.data.data;
  },
  async listLabRequests(params?: ListQueryParams) {
    const res = await axiosClient.get<ApiSuccessResponse<LabRequestItem[]>>(
      API_ENDPOINTS.LAB_REQUESTS,
      { params }
    );
    return { data: res.data.data, pagination: res.data.pagination! };
  },
  async createLabRequest(payload: Record<string, unknown>) {
    const res = await axiosClient.post(API_ENDPOINTS.LAB_REQUESTS, payload);
    return res.data.data;
  },
  async updateLabStatus(id: string, status: string, sampleId?: string) {
    const res = await axiosClient.patch(`${API_ENDPOINTS.LAB_REQUESTS}/${id}/status`, {
      status,
      sampleId
    });
    return res.data.data;
  },
  async enterLabResult(id: string, payload: Record<string, unknown>) {
    const res = await axiosClient.post(`${API_ENDPOINTS.LAB_REQUESTS}/${id}/result`, payload);
    return res.data.data;
  },
  async verifyLabResult(id: string) {
    const res = await axiosClient.patch(`${API_ENDPOINTS.LAB_REQUESTS}/${id}/verify`);
    return res.data.data;
  },

  // Notifications
  async listNotifications(params?: ListQueryParams) {
    const res = await axiosClient.get<
      ApiSuccessResponse<{ items: NotificationItem[]; unreadCount: number }>
    >(API_ENDPOINTS.NOTIFICATIONS, { params });
    return res.data.data;
  },
  async markNotificationRead(id: string) {
    await axiosClient.patch(`${API_ENDPOINTS.NOTIFICATIONS}/${id}/read`);
  },
  async markAllNotificationsRead() {
    await axiosClient.patch(`${API_ENDPOINTS.NOTIFICATIONS}/read-all`);
  }
};
