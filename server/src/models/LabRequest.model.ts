import mongoose, { Document, Schema, Types } from 'mongoose';
import { LAB_REQUEST_STATUSES, LabRequestStatus } from '../constants/statuses';

export interface ILabRequest extends Document {
  requestNumber: string;
  patientId: Types.ObjectId;
  doctorId: Types.ObjectId;
  medicalRecordId?: Types.ObjectId | null;
  outpatientVisitId?: Types.ObjectId | null;
  admissionId?: Types.ObjectId | null;
  testId: Types.ObjectId;
  priceSnapshot: number;
  priority: 'Routine' | 'Urgent' | 'STAT';
  clinicalNotes?: string;
  status: LabRequestStatus;
  sampleId?: string;
  sampleCollectedAt?: Date | null;
  sampleCollectedBy?: Types.ObjectId | null;
  assignedLabStaffId?: Types.ObjectId | null;
  cancellationReason?: string;
  isBilled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const labRequestSchema = new Schema<ILabRequest>(
  {
    requestNumber: { type: String, required: true, unique: true, trim: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true },
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true },
    medicalRecordId: { type: Schema.Types.ObjectId, ref: 'MedicalRecord', default: null },
    outpatientVisitId: { type: Schema.Types.ObjectId, ref: 'OutpatientVisit', default: null, index: true },
    admissionId: { type: Schema.Types.ObjectId, ref: 'Admission', default: null },
    testId: { type: Schema.Types.ObjectId, ref: 'LaboratoryTest', required: true },
    priceSnapshot: { type: Number, required: true, min: 0 },
    priority: { type: String, enum: ['Routine', 'Urgent', 'STAT'], default: 'Routine' },
    clinicalNotes: { type: String, trim: true, maxlength: 1000 },
    status: {
      type: String,
      enum: LAB_REQUEST_STATUSES,
      default: 'Requested'
    },
    sampleId: { type: String, sparse: true, unique: true, trim: true },
    sampleCollectedAt: { type: Date, default: null },
    sampleCollectedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    assignedLabStaffId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    cancellationReason: { type: String, trim: true },
    isBilled: { type: Boolean, default: false, index: true }
  },
  { timestamps: true }
);

labRequestSchema.index({ status: 1, priority: 1, createdAt: 1 });
labRequestSchema.index({ patientId: 1, createdAt: -1 });
labRequestSchema.index({ doctorId: 1, status: 1 });

export const LabRequestModel = mongoose.model<ILabRequest>('LabRequest', labRequestSchema);
