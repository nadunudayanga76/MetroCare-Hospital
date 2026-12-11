import mongoose, { Document, Schema, Types } from 'mongoose';
import { ADMISSION_STATUSES, AdmissionStatus } from '../constants/statuses';

export interface IAdmission extends Document {
  admissionNumber: string;
  patientId: Types.ObjectId;
  admittingDoctorId: Types.ObjectId;
  assignedNurseIds: Types.ObjectId[];
  departmentId: Types.ObjectId;
  wardId: Types.ObjectId;
  bedId: Types.ObjectId;
  admissionDate: Date;
  expectedDischargeDate?: Date | null;
  dischargeDate?: Date | null;
  admissionReason: string;
  dischargeSummary?: string;
  status: AdmissionStatus;
  dailyRateSnapshot: number;
  transferHistory: Array<{
    fromBedId: Types.ObjectId;
    toBedId: Types.ObjectId;
    transferredAt: Date;
    transferredBy: Types.ObjectId;
    reason: string;
  }>;
  isBilled: boolean;
  admittedBy: Types.ObjectId;
  dischargedBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const admissionSchema = new Schema<IAdmission>(
  {
    admissionNumber: { type: String, required: true, unique: true, trim: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true },
    admittingDoctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true, index: true },
    assignedNurseIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
    wardId: { type: Schema.Types.ObjectId, ref: 'Ward', required: true, index: true },
    bedId: { type: Schema.Types.ObjectId, ref: 'Bed', required: true },
    admissionDate: { type: Date, default: Date.now, required: true },
    expectedDischargeDate: { type: Date, default: null },
    dischargeDate: { type: Date, default: null },
    admissionReason: { type: String, required: true, trim: true, maxlength: 1000 },
    dischargeSummary: { type: String, trim: true, maxlength: 2000 },
    status: {
      type: String,
      enum: ADMISSION_STATUSES,
      default: 'Admitted',
      index: true
    },
    dailyRateSnapshot: { type: Number, required: true, min: 0 },
    transferHistory: [
      {
        fromBedId: { type: Schema.Types.ObjectId, ref: 'Bed', required: true },
        toBedId: { type: Schema.Types.ObjectId, ref: 'Bed', required: true },
        transferredAt: { type: Date, default: Date.now },
        transferredBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        reason: { type: String, required: true }
      }
    ],
    isBilled: { type: Boolean, default: false, index: true },
    admittedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    dischargedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
);

// Guarantees zero duplicate active bed allocations at the database layer
admissionSchema.index(
  { bedId: 1 },
  { unique: true, partialFilterExpression: { status: 'Admitted' } }
);
// Guarantees a patient cannot have two concurrent active admissions
admissionSchema.index(
  { patientId: 1 },
  { unique: true, partialFilterExpression: { status: 'Admitted' } }
);

export const AdmissionModel = mongoose.model<IAdmission>('Admission', admissionSchema);
