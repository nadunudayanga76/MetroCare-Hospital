export const ROLE_CODES = {
  ADMIN: 'ADMIN',
  DOCTOR: 'DOCTOR',
  NURSE: 'NURSE',
  RECEPTIONIST: 'RECEPTIONIST',
  LAB_STAFF: 'LAB_STAFF',
  PHARMACIST: 'PHARMACIST',
  ACCOUNTANT: 'ACCOUNTANT',
  PATIENT: 'PATIENT'
} as const;

export type RoleCode = (typeof ROLE_CODES)[keyof typeof ROLE_CODES];

export const ROLE_DEFINITIONS: ReadonlyArray<{
  code: RoleCode;
  name: string;
  description: string;
}> = [
  {
    code: ROLE_CODES.ADMIN,
    name: 'Administrator',
    description: 'Complete hospital administration, users, roles, departments, reports, and audit logs.'
  },
  {
    code: ROLE_CODES.DOCTOR,
    name: 'Doctor',
    description: 'Assigned patient care, consultations, EMR diagnoses, prescriptions, lab requests, and schedule.'
  },
  {
    code: ROLE_CODES.NURSE,
    name: 'Nurse',
    description: 'Assigned patient observations, vitals, nursing notes, and inpatient care activities.'
  },
  {
    code: ROLE_CODES.RECEPTIONIST,
    name: 'Receptionist',
    description: 'Patient registration, appointment booking, outpatient check-in, and admission administration.'
  },
  {
    code: ROLE_CODES.LAB_STAFF,
    name: 'Laboratory Staff',
    description: 'Laboratory test requests, sample collection, result entry, verification, and reports.'
  },
  {
    code: ROLE_CODES.PHARMACIST,
    name: 'Pharmacist',
    description: 'Medicine inventory, stock management, expiry monitoring, and prescription dispensing.'
  },
  {
    code: ROLE_CODES.ACCOUNTANT,
    name: 'Accountant',
    description: 'Invoices, consultation/lab/pharmacy/admission billing, payment recording, and revenue reports.'
  },
  {
    code: ROLE_CODES.PATIENT,
    name: 'Patient',
    description: 'Self-registered patient portal for booking appointments and viewing personal visits, clinical records, lab results, prescriptions, and invoices.'
  }
];
