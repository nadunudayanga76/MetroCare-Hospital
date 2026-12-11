import { z } from 'zod';
import { LAB_REQUEST_STATUSES } from '../constants/statuses';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid ObjectId');
const idParam = z.object({ id: objectId });

export const createMedicalRecordSchema = z.object({
  body: z.object({
    patientId: objectId,
    appointmentId: objectId.optional(),
    outpatientVisitId: objectId.optional(),
    admissionId: objectId.optional(),
    chiefComplaint: z.string().trim().min(3).max(500),
    symptoms: z.string().trim().max(1500).optional(),
    vitals: z
      .object({
        bloodPressure: z.string().optional(),
        heartRate: z.coerce.number().optional(),
        temperatureC: z.coerce.number().optional(),
        respiratoryRate: z.coerce.number().optional(),
        spo2: z.coerce.number().optional(),
        weightKg: z.coerce.number().optional(),
        heightCm: z.coerce.number().optional()
      })
      .optional(),
    examinationNotes: z.string().trim().max(3000).optional(),
    diagnoses: z
      .array(
        z.object({
          code: z.string().trim().optional(),
          description: z.string().trim().min(2),
          type: z.enum(['Primary', 'Secondary']).optional()
        })
      )
      .min(1, 'At least one diagnosis is required'),
    treatmentPlan: z.string().trim().max(3000).optional(),
    doctorNotes: z.string().trim().max(3000).optional(),
    followUpDate: z.string().optional()
  })
});

export const amendMedicalRecordSchema = z.object({
  params: idParam,
  body: z.object({
    reason: z.string().trim().min(5, 'Amendment reason is required').max(300),
    changesSummary: z.string().trim().min(5, 'Summary of clinical changes is required').max(1000),
    treatmentPlan: z.string().trim().max(3000).optional(),
    doctorNotes: z.string().trim().max(3000).optional(),
    diagnoses: z
      .array(
        z.object({
          code: z.string().trim().optional(),
          description: z.string().trim().min(2),
          type: z.enum(['Primary', 'Secondary']).optional()
        })
      )
      .optional(),
    followUpDate: z.string().optional()
  })
});

export const createNursingNoteSchema = z.object({
  body: z.object({
    patientId: objectId,
    admissionId: objectId.optional(),
    vitals: z
      .object({
        bloodPressure: z.string().optional(),
        heartRate: z.coerce.number().optional(),
        temperatureC: z.coerce.number().optional(),
        respiratoryRate: z.coerce.number().optional(),
        spo2: z.coerce.number().optional()
      })
      .optional(),
    observationNotes: z.string().trim().min(3).max(2000),
    careActions: z.string().trim().max(2000).optional(),
    medicationAdministered: z
      .array(
        z.object({
          medicineName: z.string().trim().min(1),
          dose: z.string().trim().min(1),
          notes: z.string().optional()
        })
      )
      .optional()
  })
});

export const createPrescriptionSchema = z.object({
  body: z.object({
    patientId: objectId,
    medicalRecordId: objectId,
    outpatientVisitId: objectId.optional(),
    items: z
      .array(
        z.object({
          medicineId: objectId.optional(),
          medicineNameSnapshot: z.string().trim().min(2),
          dosage: z.string().trim().min(1),
          frequency: z.string().trim().min(1),
          durationDays: z.coerce.number().int().min(1),
          quantityPrescribed: z.coerce.number().int().min(1),
          instructions: z.string().trim().optional()
        })
      )
      .min(1, 'At least one prescribed medicine is required'),
    notes: z.string().trim().max(1000).optional()
  })
});

export const createLabTestSchema = z.object({
  body: z.object({
    testCode: z.string().trim().min(2).max(20),
    name: z.string().trim().min(2).max(120),
    category: z.string().trim().min(2).max(80),
    specimenType: z.string().trim().min(2).max(80),
    price: z.coerce.number().min(0),
    turnaroundHours: z.coerce.number().int().min(1).optional(),
    referenceParameters: z
      .array(
        z.object({
          parameterName: z.string().trim().min(1),
          unit: z.string().optional(),
          normalRangeMin: z.coerce.number().optional(),
          normalRangeMax: z.coerce.number().optional(),
          normalText: z.string().optional()
        })
      )
      .optional()
  })
});

export const createLabRequestSchema = z.object({
  body: z.object({
    patientId: objectId,
    testId: objectId,
    medicalRecordId: objectId.optional(),
    outpatientVisitId: objectId.optional(),
    admissionId: objectId.optional(),
    priority: z.enum(['Routine', 'Urgent', 'STAT']).optional(),
    clinicalNotes: z.string().trim().max(1000).optional()
  })
});

export const updateLabStatusSchema = z.object({
  params: idParam,
  body: z.object({
    status: z.enum(LAB_REQUEST_STATUSES),
    sampleId: z.string().trim().optional(),
    cancellationReason: z.string().trim().optional()
  })
});

export const enterLabResultSchema = z.object({
  params: idParam,
  body: z.object({
    parameters: z
      .array(
        z.object({
          parameterName: z.string().trim().min(1),
          value: z.string().trim().min(1),
          unit: z.string().optional(),
          referenceRange: z.string().optional(),
          flag: z.enum(['Normal', 'Low', 'High', 'Critical']).optional()
        })
      )
      .min(1, 'At least one result parameter is required'),
    interpretation: z.string().trim().max(2000).optional(),
    remarks: z.string().trim().max(1000).optional()
  })
});
