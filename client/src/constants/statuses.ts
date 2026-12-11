export type BadgeVariant = 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'clinical';

export const STATUS_BADGE_MAP: Record<string, BadgeVariant> = {
  // General & Patient
  Active: 'success',
  Inactive: 'neutral',
  Deceased: 'danger',

  // Appointments
  Scheduled: 'info',
  Confirmed: 'clinical',
  'Checked In': 'warning',
  'In Progress': 'clinical',
  Completed: 'success',
  Cancelled: 'danger',
  'No Show': 'danger',

  // Lab
  Requested: 'info',
  'Sample Collected': 'warning',
  Processing: 'clinical',
  Verified: 'success',

  // Pharmacy & Prescriptions
  Pending: 'warning',
  'Partially Dispensed': 'info',
  Dispensed: 'success',

  // Billing & Payments
  'Partially Paid': 'info',
  Paid: 'success',
  Refunded: 'neutral',

  // Inpatient / Beds
  Available: 'success',
  Occupied: 'warning',
  Maintenance: 'neutral',
  Reserved: 'info',
  Admitted: 'clinical',
  Discharged: 'success',
  Transferred: 'info',

  // Staff / Leave / Attendance
  Present: 'success',
  Absent: 'danger',
  Late: 'warning',
  'Half Day': 'info',
  'On Leave': 'neutral',
  Approved: 'success',
  Rejected: 'danger',
  Suspended: 'danger',
  Terminated: 'danger'
};
