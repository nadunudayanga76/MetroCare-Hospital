import { z } from 'zod';
import { APPOINTMENT_STATUSES, PATIENT_STATUSES } from '../constants/statuses';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid ObjectId format');
const idParam = z.object({ id: objectId });

// Departments
export const createDepartmentSchema = z.object({
  body: z.object({
    code: z.string().trim().min(2).max(20),
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(500).optional(),
    headDoctorId: objectId.nullable().optional(),
    location: z.string().trim().max(120).optional(),
    contactExtension: z.string().trim().max(30).optional()
  })
});

export const updateDepartmentSchema = z.object({
  params: idParam,
  body: z.object({
    name: z.string().trim().min(2).max(100).optional(),
    description: z.string().trim().max(500).optional(),
    headDoctorId: objectId.nullable().optional(),
    location: z.string().trim().max(120).optional(),
    contactExtension: z.string().trim().max(30).optional(),
    isActive: z.boolean().optional()
  })
});

// Patients
export const createPatientSchema = z.object({
  body: z.object({
    firstName: z.string().trim().min(1).max(80),
    lastName: z.string().trim().min(1).max(80),
    dateOfBirth: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Valid date of birth required'),
    gender: z.enum(['Male', 'Female', 'Other']),
    bloodGroup: z
      .enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'])
      .optional(),
    contactNumber: z.string().trim().min(5).max(30),
    email: z.string().trim().email().optional().or(z.literal('')),
    address: z
      .object({
        street: z.string().trim().optional(),
        city: z.string().trim().optional(),
        state: z.string().trim().optional(),
        postalCode: z.string().trim().optional(),
        country: z.string().trim().optional()
      })
      .optional(),
    emergencyContact: z.object({
      name: z.string().trim().min(1),
      relationship: z.string().trim().min(1),
      phone: z.string().trim().min(5)
    }),
    medicalOverview: z
      .object({
        allergies: z.array(z.string().trim()).optional(),
        chronicConditions: z.array(z.string().trim()).optional(),
        notes: z.string().trim().optional()
      })
      .optional()
  })
});

export const updatePatientSchema = z.object({
  params: idParam,
  body: z.object({
    firstName: z.string().trim().min(1).max(80).optional(),
    lastName: z.string().trim().min(1).max(80).optional(),
    dateOfBirth: z.string().optional(),
    gender: z.enum(['Male', 'Female', 'Other']).optional(),
    bloodGroup: z
      .enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'])
      .optional(),
    contactNumber: z.string().trim().min(5).max(30).optional(),
    email: z.string().trim().email().optional().or(z.literal('')),
    address: z.record(z.string().optional()).optional(),
    emergencyContact: z
      .object({
        name: z.string().trim().min(1),
        relationship: z.string().trim().min(1),
        phone: z.string().trim().min(5)
      })
      .optional(),
    medicalOverview: z
      .object({
        allergies: z.array(z.string().trim()).optional(),
        chronicConditions: z.array(z.string().trim()).optional(),
        notes: z.string().trim().optional()
      })
      .optional(),
    status: z.enum(PATIENT_STATUSES).optional()
  })
});

// Doctors
export const createDoctorSchema = z.object({
  body: z.object({
    userId: objectId,
    departmentId: objectId,
    licenseNumber: z.string().trim().min(3).max(60),
    specialization: z.string().trim().min(2).max(120),
    qualifications: z.array(z.string().trim()).optional(),
    experienceYears: z.coerce.number().min(0).max(70).optional(),
    consultationFee: z.coerce.number().min(0),
    bio: z.string().trim().max(1000).optional()
  })
});

export const updateDoctorSchema = z.object({
  params: idParam,
  body: z.object({
    departmentId: objectId.optional(),
    licenseNumber: z.string().trim().min(3).max(60).optional(),
    specialization: z.string().trim().min(2).max(120).optional(),
    qualifications: z.array(z.string().trim()).optional(),
    experienceYears: z.coerce.number().min(0).max(70).optional(),
    consultationFee: z.coerce.number().min(0).optional(),
    bio: z.string().trim().max(1000).optional(),
    isActive: z.boolean().optional()
  })
});

export const updateDoctorScheduleSchema = z.object({
  params: idParam,
  body: z.object({
    availabilitySchedule: z.array(
      z.object({
        dayOfWeek: z.number().int().min(0).max(6),
        startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:mm format'),
        endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:mm format'),
        slotDurationMinutes: z.number().int().min(10).max(120).default(30),
        isAvailable: z.boolean().default(true)
      })
    ),
    unavailableDates: z
      .array(
        z.object({
          date: z.string(),
          reason: z.string().optional()
        })
      )
      .optional()
  })
});

// Appointments
export const bookAppointmentSchema = z.object({
  body: z.object({
    patientId: objectId.optional(),
    doctorId: objectId,
    scheduledStart: z.string().datetime({ offset: true }).or(z.string().min(10)),
    scheduledEnd: z.string().datetime({ offset: true }).or(z.string().min(10)),
    visitType: z.enum(['Consultation', 'Follow-Up', 'Emergency', 'Procedure']).optional(),
    reason: z.string().trim().min(3).max(500)
  })
});

export const rescheduleAppointmentSchema = z.object({
  params: idParam,
  body: z.object({
    scheduledStart: z.string().min(10),
    scheduledEnd: z.string().min(10),
    note: z.string().trim().max(300).optional()
  })
});

export const updateAppointmentStatusSchema = z.object({
  params: idParam,
  body: z.object({
    status: z.enum(APPOINTMENT_STATUSES),
    note: z.string().trim().max(300).optional()
  })
});

export const cancelAppointmentSchema = z.object({
  params: idParam,
  body: z.object({
    reason: z.string().trim().min(3, 'Cancellation reason is required').max(300)
  })
});

// Outpatient & Inpatient
export const createOutpatientVisitSchema = z.object({
  body: z.object({
    patientId: objectId,
    doctorId: objectId,
    appointmentId: objectId.optional(),
    chiefComplaint: z.string().trim().max(500).optional(),
    triageVitals: z
      .object({
        bloodPressure: z.string().optional(),
        heartRate: z.coerce.number().optional(),
        temperatureC: z.coerce.number().optional(),
        respiratoryRate: z.coerce.number().optional(),
        spo2: z.coerce.number().optional(),
        weightKg: z.coerce.number().optional()
      })
      .optional()
  })
});

export const createWardSchema = z.object({
  body: z.object({
    code: z.string().trim().min(2).max(20),
    name: z.string().trim().min(2).max(100),
    type: z.enum([
      'General',
      'ICU',
      'NICU',
      'Private',
      'Semi-Private',
      'Maternity',
      'Emergency',
      'Surgical'
    ]),
    departmentId: objectId,
    floor: z.string().trim().optional(),
    dailyRate: z.coerce.number().min(0)
  })
});

export const createBedSchema = z.object({
  body: z.object({
    wardId: objectId,
    bedNumber: z.string().trim().min(1).max(20),
    status: z.enum(['Available', 'Maintenance', 'Reserved']).optional()
  })
});

export const admitPatientSchema = z.object({
  body: z.object({
    patientId: objectId,
    admittingDoctorId: objectId,
    assignedNurseIds: z.array(objectId).optional(),
    wardId: objectId,
    bedId: objectId,
    expectedDischargeDate: z.string().optional(),
    admissionReason: z.string().trim().min(3).max(1000)
  })
});

export const transferBedSchema = z.object({
  params: idParam,
  body: z.object({
    targetBedId: objectId,
    reason: z.string().trim().min(3).max(300)
  })
});

export const dischargePatientSchema = z.object({
  params: idParam,
  body: z.object({
    dischargeSummary: z.string().trim().min(5).max(2000)
  })
});
