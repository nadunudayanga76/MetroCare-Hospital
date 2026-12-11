import { axiosClient } from '@/api/axiosClient';
import { API_ENDPOINTS } from '@/api/endpoints';
import { ApiSuccessResponse, ListQueryParams, PaginationMeta } from '@/types/api.types';

export interface DepartmentItem {
  _id: string;
  code: string;
  name: string;
  description?: string;
  location?: string;
  contactExtension?: string;
  isActive: boolean;
  activeDoctorCount?: number;
}

export interface PatientItem {
  _id: string;
  patientId: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: 'Male' | 'Female' | 'Other';
  bloodGroup: string;
  contactNumber: string;
  email?: string;
  address?: {
    street?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  };
  emergencyContact: {
    name: string;
    relationship: string;
    phone: string;
  };
  medicalOverview?: {
    allergies?: string[];
    chronicConditions?: string[];
    notes?: string;
  };
  status: string;
  registrationDate: string;
  recentAppointments?: AppointmentItem[];
  recentAdmissions?: AdmissionItem[];
  documents?: Array<{
    _id: string;
    title: string;
    category: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
    isClinical: boolean;
    createdAt: string;
  }>;
}

export interface DoctorItem {
  _id: string;
  doctorCode: string;
  userId: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
  };
  departmentId: {
    _id: string;
    name: string;
    code: string;
  };
  licenseNumber: string;
  specialization: string;
  qualifications: string[];
  experienceYears: number;
  consultationFee: number;
  bio?: string;
  availabilitySchedule: Array<{
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    slotDurationMinutes: number;
    isAvailable: boolean;
  }>;
  isActive: boolean;
}

export interface AppointmentItem {
  _id: string;
  appointmentNumber: string;
  patientId: {
    _id: string;
    patientId: string;
    firstName: string;
    lastName: string;
    contactNumber?: string;
  };
  doctorId: {
    _id: string;
    doctorCode?: string;
    specialization?: string;
    userId: { firstName: string; lastName: string };
  };
  departmentId: { _id: string; name: string; code: string };
  scheduledStart: string;
  scheduledEnd: string;
  visitType: string;
  reason: string;
  status: string;
  consultationFeeSnapshot: number;
}

export interface WardItem {
  _id: string;
  code: string;
  name: string;
  type: string;
  departmentId: { _id: string; name: string; code: string };
  floor?: string;
  dailyRate: number;
  bedSummary: { total: number; available: number; occupied: number };
}

export interface BedItem {
  _id: string;
  wardId: { _id: string; name: string; code: string; type: string; dailyRate: number };
  bedNumber: string;
  status: string;
  currentAdmissionId?: {
    _id: string;
    admissionNumber: string;
    patientId?: { patientId: string; firstName: string; lastName: string };
  } | null;
}

export interface AdmissionItem {
  _id: string;
  admissionNumber: string;
  patientId: { _id: string; patientId: string; firstName: string; lastName: string };
  admittingDoctorId: { _id: string; userId: { firstName: string; lastName: string } };
  wardId: { _id: string; name: string; code: string; type: string };
  bedId: { _id: string; bedNumber: string; status: string };
  admissionDate: string;
  dischargeDate?: string | null;
  admissionReason: string;
  dischargeSummary?: string;
  status: string;
  dailyRateSnapshot: number;
}

export interface OutpatientVisitItem {
  _id: string;
  visitNumber: string;
  patientId: { _id: string; patientId: string; firstName: string; lastName: string };
  doctorId: { _id: string; userId: { firstName: string; lastName: string } };
  departmentId: { _id: string; name: string };
  visitDate: string;
  chiefComplaint?: string;
  status: string;
}

export const coreService = {
  // Departments
  async listDepartments(params?: ListQueryParams) {
    const res = await axiosClient.get<ApiSuccessResponse<DepartmentItem[]>>(
      API_ENDPOINTS.DEPARTMENTS,
      { params }
    );
    return { data: res.data.data, pagination: res.data.pagination! };
  },
  async createDepartment(payload: Record<string, unknown>) {
    const res = await axiosClient.post<ApiSuccessResponse<DepartmentItem>>(
      API_ENDPOINTS.DEPARTMENTS,
      payload
    );
    return res.data.data;
  },
  async updateDepartment(id: string, payload: Record<string, unknown>) {
    const res = await axiosClient.patch<ApiSuccessResponse<DepartmentItem>>(
      `${API_ENDPOINTS.DEPARTMENTS}/${id}`,
      payload
    );
    return res.data.data;
  },

  // Patients
  async listPatients(params?: ListQueryParams): Promise<{
    data: PatientItem[];
    pagination: PaginationMeta;
  }> {
    const res = await axiosClient.get<ApiSuccessResponse<PatientItem[]>>(API_ENDPOINTS.PATIENTS, {
      params
    });
    return { data: res.data.data, pagination: res.data.pagination! };
  },
  async getPatient(id: string) {
    const res = await axiosClient.get<ApiSuccessResponse<PatientItem>>(
      `${API_ENDPOINTS.PATIENTS}/${id}`
    );
    return res.data.data;
  },
  async createPatient(payload: Record<string, unknown>) {
    const res = await axiosClient.post<ApiSuccessResponse<PatientItem>>(
      API_ENDPOINTS.PATIENTS,
      payload
    );
    return res.data.data;
  },
  async updatePatient(id: string, payload: Record<string, unknown>) {
    const res = await axiosClient.patch<ApiSuccessResponse<PatientItem>>(
      `${API_ENDPOINTS.PATIENTS}/${id}`,
      payload
    );
    return res.data.data;
  },
  async uploadPatientDocument(patientId: string, formData: FormData) {
    const res = await axiosClient.post(
      `${API_ENDPOINTS.PATIENTS}/${patientId}/documents`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return res.data.data;
  },
  async downloadPatientDocument(patientId: string, docId: string, filename: string) {
    const res = await axiosClient.get(
      `${API_ENDPOINTS.PATIENTS}/${patientId}/documents/${docId}/download`,
      { responseType: 'blob' }
    );
    const url = window.URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },

  // Doctors
  async listDoctors(params?: ListQueryParams) {
    const res = await axiosClient.get<ApiSuccessResponse<DoctorItem[]>>(API_ENDPOINTS.DOCTORS, {
      params
    });
    return { data: res.data.data, pagination: res.data.pagination! };
  },
  async createDoctor(payload: Record<string, unknown>) {
    const res = await axiosClient.post<ApiSuccessResponse<DoctorItem>>(
      API_ENDPOINTS.DOCTORS,
      payload
    );
    return res.data.data;
  },
  async updateDoctor(id: string, payload: Record<string, unknown>) {
    const res = await axiosClient.patch<ApiSuccessResponse<DoctorItem>>(
      `${API_ENDPOINTS.DOCTORS}/${id}`,
      payload
    );
    return res.data.data;
  },
  async updateDoctorSchedule(id: string, payload: Record<string, unknown>) {
    const res = await axiosClient.put<ApiSuccessResponse<DoctorItem>>(
      `${API_ENDPOINTS.DOCTORS}/${id}/schedule`,
      payload
    );
    return res.data.data;
  },
  async getAvailableSlots(doctorId: string, date: string) {
    const res = await axiosClient.get<
      ApiSuccessResponse<{
        date: string;
        slots: Array<{ start: string; end: string; available: boolean }>;
        reason?: string;
      }>
    >(`${API_ENDPOINTS.DOCTORS}/${doctorId}/available-slots`, { params: { date } });
    return res.data.data;
  },

  // Appointments
  async listAppointments(params?: ListQueryParams) {
    const res = await axiosClient.get<ApiSuccessResponse<AppointmentItem[]>>(
      API_ENDPOINTS.APPOINTMENTS,
      { params }
    );
    return { data: res.data.data, pagination: res.data.pagination! };
  },
  async bookAppointment(payload: Record<string, unknown>) {
    const res = await axiosClient.post<ApiSuccessResponse<AppointmentItem>>(
      API_ENDPOINTS.APPOINTMENTS,
      payload
    );
    return res.data.data;
  },
  async updateAppointmentStatus(id: string, status: string, note?: string) {
    const res = await axiosClient.patch<ApiSuccessResponse<AppointmentItem>>(
      `${API_ENDPOINTS.APPOINTMENTS}/${id}/status`,
      { status, note }
    );
    return res.data.data;
  },
  async rescheduleAppointment(id: string, payload: { scheduledStart: string; scheduledEnd: string; note?: string }) {
    const res = await axiosClient.patch<ApiSuccessResponse<AppointmentItem>>(
      `${API_ENDPOINTS.APPOINTMENTS}/${id}/reschedule`,
      payload
    );
    return res.data.data;
  },
  async cancelAppointment(id: string, reason: string) {
    const res = await axiosClient.post<ApiSuccessResponse<AppointmentItem>>(
      `${API_ENDPOINTS.APPOINTMENTS}/${id}/cancel`,
      { reason }
    );
    return res.data.data;
  },

  // Outpatient & Inpatient
  async listVisits(params?: ListQueryParams) {
    const res = await axiosClient.get<ApiSuccessResponse<OutpatientVisitItem[]>>(
      API_ENDPOINTS.OUTPATIENT_VISITS,
      { params }
    );
    return { data: res.data.data, pagination: res.data.pagination! };
  },
  async createVisit(payload: Record<string, unknown>) {
    const res = await axiosClient.post(API_ENDPOINTS.OUTPATIENT_VISITS, payload);
    return res.data.data;
  },
  async getVisitJourney(visitId: string) {
    const res = await axiosClient.get(`${API_ENDPOINTS.OUTPATIENT_VISITS}/${visitId}/journey`);
    return res.data.data;
  },
  async listWards() {
    const res = await axiosClient.get<ApiSuccessResponse<WardItem[]>>(API_ENDPOINTS.WARDS);
    return res.data.data;
  },
  async createWard(payload: Record<string, unknown>) {
    const res = await axiosClient.post(API_ENDPOINTS.WARDS, payload);
    return res.data.data;
  },
  async listBeds(params?: Record<string, string>) {
    const res = await axiosClient.get<ApiSuccessResponse<BedItem[]>>(API_ENDPOINTS.BEDS, {
      params
    });
    return res.data.data;
  },
  async createBed(payload: Record<string, unknown>) {
    const res = await axiosClient.post(API_ENDPOINTS.BEDS, payload);
    return res.data.data;
  },
  async listAdmissions(params?: ListQueryParams) {
    const res = await axiosClient.get<ApiSuccessResponse<AdmissionItem[]>>(
      API_ENDPOINTS.ADMISSIONS,
      { params }
    );
    return { data: res.data.data, pagination: res.data.pagination! };
  },
  async admitPatient(payload: Record<string, unknown>) {
    const res = await axiosClient.post(API_ENDPOINTS.ADMISSIONS, payload);
    return res.data.data;
  },
  async transferBed(admissionId: string, payload: { targetBedId: string; reason: string }) {
    const res = await axiosClient.patch(`${API_ENDPOINTS.ADMISSIONS}/${admissionId}/transfer`, payload);
    return res.data.data;
  },
  async dischargePatient(admissionId: string, dischargeSummary: string) {
    const res = await axiosClient.post(`${API_ENDPOINTS.ADMISSIONS}/${admissionId}/discharge`, {
      dischargeSummary
    });
    return res.data.data;
  }
};
