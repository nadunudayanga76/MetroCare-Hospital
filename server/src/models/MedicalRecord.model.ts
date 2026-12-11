import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IMedicalRecord extends Document {
  recordNumber: string;
  patientId: Types.ObjectId;
  doctorId: Types.ObjectId;
  appointmentId?: Types.ObjectId | null;
  outpatientVisitId?: Types.ObjectId | null;
  admissionId?: Types.ObjectId | null;
  visitDate: Date;
  chiefComplaint: string;
  symptoms?: string;
  vitals?: {
    bloodPressure?: string;
    heartRate?: number;
    temperatureC?: number;
    respiratoryRate?: number;
    spo2?: number;
    weightKg?: number;
    heightCm?: number;
  };
  examinationNotes?: string;
  diagnoses: Array<{
    code?: string;
    description: string;
    type: 'Primary' | 'Secondary';
  }>;
  treatmentPlan?: string;
  doctorNotes?: string;
  followUpDate?: Date | null;
  status: 'Draft' | 'Finalized';
  version: number;
  amendments: Array<{
    version: number;
    amendedBy: Types.ObjectId;
    amendedAt: Date;
    reason: string;
    changesSummary: string;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const medicalRecordSchema = new Schema<IMedicalRecord>(
  {
    recordNumber: { type: String, required: true, unique: true, trim: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true },
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true },
    appointmentId: { type: Schema.Types.ObjectId, ref: 'Appointment', default: null },
    outpatientVisitId: { type: Schema.Types.ObjectId, ref: 'OutpatientVisit', default: null },
    admissionId: { type: Schema.Types.ObjectId, ref: 'Admission', default: null },
    visitDate: { type: Date, default: Date.now },
    chiefComplaint: { type: String, required: true, trim: true, maxlength: 500 },
    symptoms: { type: String, trim: true, maxlength: 1500 },
    vitals: {
      bloodPressure: String,
      heartRate: Number,
      temperatureC: Number,
      respiratoryRate: Number,
      spo2: Number,
      weightKg: Number,
      heightCm: Number
    },
    examinationNotes: { type: String, trim: true, maxlength: 3000 },
    diagnoses: [
      {
        code: { type: String, trim: true },
        description: { type: String, required: true, trim: true },
        type: { type: String, enum: ['Primary', 'Secondary'], default: 'Primary' }
      }
    ],
    treatmentPlan: { type: String, trim: true, maxlength: 3000 },
    doctorNotes: { type: String, trim: true, maxlength: 3000 },
    followUpDate: { type: Date, default: null },
    status: { type: String, enum: ['Draft', 'Finalized'], default: 'Finalized' },
    version: { type: Number, default: 1, min: 1 },
    amendments: [
      {
        version: { type: Number, required: true },
        amendedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        amendedAt: { type: Date, default: Date.now },
        reason: { type: String, required: true, trim: true },
        changesSummary: { type: String, required: true, trim: true }
      }
    ]
  },
  { timestamps: true }
);

medicalRecordSchema.index({ patientId: 1, visitDate: -1 });
medicalRecordSchema.index({ doctorId: 1, visitDate: -1 });

export const MedicalRecordModel = mongoose.model<IMedicalRecord>(
  'MedicalRecord',
  medicalRecordSchema
);
