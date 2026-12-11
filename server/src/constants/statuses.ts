export const APPOINTMENT_STATUSES = [
  'Scheduled',
  'Confirmed',
  'Checked In',
  'In Progress',
  'Completed',
  'Cancelled',
  'No Show'
] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const LAB_REQUEST_STATUSES = [
  'Requested',
  'Sample Collected',
  'Processing',
  'Completed',
  'Verified',
  'Cancelled'
] as const;
export type LabRequestStatus = (typeof LAB_REQUEST_STATUSES)[number];

export const PAYMENT_METHODS = ['Cash', 'Card', 'Bank Transfer'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = [
  'Pending',
  'Partially Paid',
  'Paid',
  'Refunded',
  'Cancelled'
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const ADMISSION_STATUSES = ['Admitted', 'Discharged', 'Transferred', 'Cancelled'] as const;
export type AdmissionStatus = (typeof ADMISSION_STATUSES)[number];

export const BED_STATUSES = ['Available', 'Occupied', 'Maintenance', 'Reserved'] as const;
export type BedStatus = (typeof BED_STATUSES)[number];

export const PRESCRIPTION_STATUSES = [
  'Pending',
  'Partially Dispensed',
  'Dispensed',
  'Cancelled'
] as const;
export type PrescriptionStatus = (typeof PRESCRIPTION_STATUSES)[number];

export const PATIENT_STATUSES = ['Active', 'Inactive', 'Deceased'] as const;
export type PatientStatus = (typeof PATIENT_STATUSES)[number];
