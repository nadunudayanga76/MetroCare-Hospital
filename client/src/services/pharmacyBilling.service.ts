import { axiosClient } from '@/api/axiosClient';
import { API_ENDPOINTS } from '@/api/endpoints';
import { ApiSuccessResponse, ListQueryParams } from '@/types/api.types';

export interface MedicineCategoryItem {
  _id: string;
  name: string;
  description?: string;
}

export interface SupplierItem {
  _id: string;
  code: string;
  name: string;
  contactPerson?: string;
  phone: string;
  email?: string;
}

export interface MedicineItem {
  _id: string;
  sku: string;
  name: string;
  genericName: string;
  categoryId: { _id: string; name: string };
  supplierId: { _id: string; name: string; code: string };
  dosageForm: string;
  strength: string;
  batchNumber: string;
  expiryDate: string;
  unitPrice: number;
  stockQuantity: number;
  reorderLevel: number;
  isActive: boolean;
}

export interface StockMovementItem {
  _id: string;
  medicineId: { _id: string; sku: string; name: string; strength: string };
  movementType: string;
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  reason: string;
  performedBy: { firstName: string; lastName: string };
  createdAt: string;
}

export interface UnbilledCharge {
  chargeType: 'Consultation' | 'Laboratory' | 'Pharmacy' | 'Admission' | 'Other';
  referenceModel: 'Appointment' | 'LabRequest' | 'Prescription' | 'Admission' | 'Manual';
  referenceId: string;
  description: string;
  quantity: number;
  unitPrice: number;
}

export interface InvoiceRow {
  _id: string;
  invoiceNumber: string;
  patientId: { _id: string; patientId: string; firstName: string; lastName: string; contactNumber?: string };
  issueDate: string;
  dueDate: string;
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  balanceAmount: number;
  paymentStatus: string;
  items?: Array<{
    _id?: string;
    chargeType: string;
    description: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
  payments?: PaymentRow[];
}

export interface PaymentRow {
  _id: string;
  receiptNumber: string;
  invoiceId: {
    _id: string;
    invoiceNumber: string;
    totalAmount: number;
    balanceAmount?: number;
    paymentStatus: string;
  };
  patientId: { _id: string; patientId: string; firstName: string; lastName: string };
  amount: number;
  type: 'Payment' | 'Refund';
  paymentMethod: string;
  transactionReference?: string;
  notes?: string;
  verificationStatus?: 'Pending Verification' | 'Verified' | 'Rejected';
  submittedByRole?: 'PATIENT' | 'STAFF';
  verifiedBy?: { firstName: string; lastName: string } | null;
  verifiedAt?: string | null;
  rejectionReason?: string;
  paymentDate: string;
  recordedBy?: { firstName: string; lastName: string };
}

export const pharmacyBillingService = {
  // Pharmacy
  async listCategories() {
    const res = await axiosClient.get<ApiSuccessResponse<MedicineCategoryItem[]>>(
      API_ENDPOINTS.PHARMACY.CATEGORIES
    );
    return res.data.data;
  },
  async createCategory(payload: { name: string; description?: string }) {
    const res = await axiosClient.post(API_ENDPOINTS.PHARMACY.CATEGORIES, payload);
    return res.data.data;
  },
  async listSuppliers() {
    const res = await axiosClient.get<ApiSuccessResponse<SupplierItem[]>>(
      API_ENDPOINTS.PHARMACY.SUPPLIERS
    );
    return res.data.data;
  },
  async createSupplier(payload: Record<string, unknown>) {
    const res = await axiosClient.post(API_ENDPOINTS.PHARMACY.SUPPLIERS, payload);
    return res.data.data;
  },
  async listMedicines(params?: ListQueryParams) {
    const res = await axiosClient.get<ApiSuccessResponse<MedicineItem[]>>(
      API_ENDPOINTS.PHARMACY.MEDICINES,
      { params }
    );
    return { data: res.data.data, pagination: res.data.pagination! };
  },
  async createMedicine(payload: Record<string, unknown>) {
    const res = await axiosClient.post(API_ENDPOINTS.PHARMACY.MEDICINES, payload);
    return res.data.data;
  },
  async adjustStock(medicineId: string, payload: Record<string, unknown>) {
    const res = await axiosClient.post(
      `${API_ENDPOINTS.PHARMACY.MEDICINES}/${medicineId}/stock-adjustment`,
      payload
    );
    return res.data.data;
  },
  async dispensePrescription(prescriptionId: string, dispenseItems: Array<{ itemIndex: number; medicineId: string; quantity: number }>) {
    const res = await axiosClient.post(API_ENDPOINTS.PHARMACY.DISPENSE(prescriptionId), {
      dispenseItems
    });
    return res.data.data;
  },
  async listStockMovements(params?: ListQueryParams) {
    const res = await axiosClient.get<ApiSuccessResponse<StockMovementItem[]>>(
      API_ENDPOINTS.PHARMACY.STOCK_MOVEMENTS,
      { params }
    );
    return { data: res.data.data, pagination: res.data.pagination! };
  },
  async getAlerts() {
    const res = await axiosClient.get<
      ApiSuccessResponse<{
        lowStock: MedicineItem[];
        expiringSoon: MedicineItem[];
        expired: MedicineItem[];
      }>
    >(API_ENDPOINTS.PHARMACY.ALERTS);
    return res.data.data;
  },

  // Billing & Payments
  async getUnbilledCharges(patientId: string) {
    const res = await axiosClient.get<
      ApiSuccessResponse<{ patient: unknown; charges: UnbilledCharge[] }>
    >(`${API_ENDPOINTS.INVOICES}/unbilled-charges/${patientId}`);
    return res.data.data;
  },
  async listInvoices(params?: ListQueryParams) {
    const res = await axiosClient.get<ApiSuccessResponse<InvoiceRow[]>>(API_ENDPOINTS.INVOICES, {
      params
    });
    return { data: res.data.data, pagination: res.data.pagination! };
  },
  async getInvoice(id: string) {
    const res = await axiosClient.get<ApiSuccessResponse<InvoiceRow>>(
      `${API_ENDPOINTS.INVOICES}/${id}`
    );
    return res.data.data;
  },
  async createInvoice(payload: Record<string, unknown>) {
    const res = await axiosClient.post<ApiSuccessResponse<InvoiceRow>>(
      API_ENDPOINTS.INVOICES,
      payload
    );
    return res.data.data;
  },
  async listPayments(params?: ListQueryParams) {
    const res = await axiosClient.get<ApiSuccessResponse<PaymentRow[]>>(API_ENDPOINTS.PAYMENTS, {
      params
    });
    return { data: res.data.data, pagination: res.data.pagination! };
  },
  async recordPayment(payload: Record<string, unknown>) {
    const res = await axiosClient.post(API_ENDPOINTS.PAYMENTS, payload);
    return res.data.data;
  },
  async submitPatientPayment(payload: {
    invoiceId: string;
    amount: number;
    paymentMethod: string;
    transactionReference: string;
    notes?: string;
  }) {
    const res = await axiosClient.post(`${API_ENDPOINTS.PAYMENTS}/patient-submit`, payload);
    return res.data.data;
  },
  async verifyPayment(paymentId: string, decision: 'Approve' | 'Reject', reason?: string) {
    const res = await axiosClient.patch(`${API_ENDPOINTS.PAYMENTS}/${paymentId}/verify`, {
      decision,
      reason: reason || undefined
    });
    return res.data.data;
  },
  async createStripeCheckout(invoiceId: string, amount?: number) {
    const res = await axiosClient.post<
      ApiSuccessResponse<{ sessionId: string; checkoutUrl: string; amount: number; currency: string }>
    >(`${API_ENDPOINTS.PAYMENTS}/stripe/checkout-session`, {
      invoiceId,
      ...(amount !== undefined ? { amount } : {})
    });
    return res.data.data;
  },
  async confirmStripeCheckout(sessionId: string) {
    const res = await axiosClient.post<
      ApiSuccessResponse<{
        alreadyProcessed: boolean;
        payment?: PaymentRow | null;
        invoice?: InvoiceRow | null;
      }>
    >(`${API_ENDPOINTS.PAYMENTS}/stripe/confirm`, { sessionId });
    return res.data.data;
  },
  async processOnlineCheckout(payload: {
    invoiceId: string;
    amount: number;
    channel: 'Card' | 'QR';
    cardBrand?: 'Visa' | 'Mastercard' | 'Amex' | 'Card';
    cardLast4?: string;
    cardholderName?: string;
    qrReference?: string;
  }) {
    const res = await axiosClient.post<
      ApiSuccessResponse<{
        payment: PaymentRow;
        invoice: InvoiceRow;
      }>
    >(`${API_ENDPOINTS.PAYMENTS}/online-checkout`, payload);
    return res.data.data;
  }
};
