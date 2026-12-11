import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ILabResult extends Document {
  labRequestId: Types.ObjectId;
  patientId: Types.ObjectId;
  parameters: Array<{
    parameterName: string;
    value: string;
    unit?: string;
    referenceRange?: string;
    flag: 'Normal' | 'Low' | 'High' | 'Critical';
  }>;
  interpretation?: string;
  remarks?: string;
  enteredBy: Types.ObjectId;
  enteredAt: Date;
  verifiedBy?: Types.ObjectId | null;
  verifiedAt?: Date | null;
  isVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const labResultSchema = new Schema<ILabResult>(
  {
    labRequestId: { type: Schema.Types.ObjectId, ref: 'LabRequest', required: true, unique: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    parameters: [
      {
        parameterName: { type: String, required: true, trim: true },
        value: { type: String, required: true, trim: true },
        unit: { type: String, trim: true },
        referenceRange: { type: String, trim: true },
        flag: { type: String, enum: ['Normal', 'Low', 'High', 'Critical'], default: 'Normal' }
      }
    ],
    interpretation: { type: String, trim: true, maxlength: 2000 },
    remarks: { type: String, trim: true, maxlength: 1000 },
    enteredBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    enteredAt: { type: Date, default: Date.now },
    verifiedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    verifiedAt: { type: Date, default: null },
    isVerified: { type: Boolean, default: false, index: true }
  },
  { timestamps: true }
);

export const LabResultModel = mongoose.model<ILabResult>('LabResult', labResultSchema);
