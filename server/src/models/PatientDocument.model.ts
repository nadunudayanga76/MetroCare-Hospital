import mongoose, { Document, Schema, Types } from 'mongoose';

export type DocumentCategory =
  | 'Identity'
  | 'Referral'
  | 'MedicalReport'
  | 'LabExternal'
  | 'Consent'
  | 'Other';

export interface IPatientDocument extends Document {
  patientId: Types.ObjectId;
  category: DocumentCategory;
  title: string;
  originalName: string;
  storageKey: string;
  storageProvider: 'local' | 's3';
  mimeType: string;
  sizeBytes: number;
  isClinical: boolean;
  uploadedBy: Types.ObjectId;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const patientDocumentSchema = new Schema<IPatientDocument>(
  {
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    category: {
      type: String,
      enum: ['Identity', 'Referral', 'MedicalReport', 'LabExternal', 'Consent', 'Other'],
      required: true
    },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    originalName: { type: String, required: true, trim: true },
    storageKey: { type: String, required: true, unique: true },
    storageProvider: { type: String, enum: ['local', 's3'], default: 'local' },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true, min: 1 },
    isClinical: { type: Boolean, default: false, index: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    isDeleted: { type: Boolean, default: false, index: true }
  },
  { timestamps: true }
);

export const PatientDocumentModel = mongoose.model<IPatientDocument>(
  'PatientDocument',
  patientDocumentSchema
);
