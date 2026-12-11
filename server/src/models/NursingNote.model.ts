import mongoose, { Document, Schema, Types } from 'mongoose';

export interface INursingNote extends Document {
  patientId: Types.ObjectId;
  admissionId?: Types.ObjectId | null;
  nurseUserId: Types.ObjectId;
  recordedAt: Date;
  vitals?: {
    bloodPressure?: string;
    heartRate?: number;
    temperatureC?: number;
    respiratoryRate?: number;
    spo2?: number;
  };
  observationNotes: string;
  careActions?: string;
  medicationAdministered: Array<{
    medicineName: string;
    dose: string;
    administeredAt: Date;
    notes?: string;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const nursingNoteSchema = new Schema<INursingNote>(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true },
    admissionId: { type: Schema.Types.ObjectId, ref: 'Admission', default: null, index: true },
    nurseUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    recordedAt: { type: Date, default: Date.now },
    vitals: {
      bloodPressure: String,
      heartRate: Number,
      temperatureC: Number,
      respiratoryRate: Number,
      spo2: Number
    },
    observationNotes: { type: String, required: true, trim: true, maxlength: 2000 },
    careActions: { type: String, trim: true, maxlength: 2000 },
    medicationAdministered: [
      {
        medicineName: { type: String, required: true, trim: true },
        dose: { type: String, required: true, trim: true },
        administeredAt: { type: Date, default: Date.now },
        notes: { type: String, trim: true }
      }
    ]
  },
  { timestamps: true }
);

nursingNoteSchema.index({ patientId: 1, recordedAt: -1 });

export const NursingNoteModel = mongoose.model<INursingNote>('NursingNote', nursingNoteSchema);
