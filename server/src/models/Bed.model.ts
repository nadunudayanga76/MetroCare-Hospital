import mongoose, { Document, Schema, Types } from 'mongoose';
import { BED_STATUSES, BedStatus } from '../constants/statuses';

export interface IBed extends Document {
  wardId: Types.ObjectId;
  bedNumber: string;
  status: BedStatus;
  currentAdmissionId?: Types.ObjectId | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const bedSchema = new Schema<IBed>(
  {
    wardId: { type: Schema.Types.ObjectId, ref: 'Ward', required: true, index: true },
    bedNumber: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: BED_STATUSES,
      default: 'Available',
      index: true
    },
    currentAdmissionId: { type: Schema.Types.ObjectId, ref: 'Admission', default: null },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

bedSchema.index({ wardId: 1, bedNumber: 1 }, { unique: true });
bedSchema.index({ wardId: 1, status: 1 });

export const BedModel = mongoose.model<IBed>('Bed', bedSchema);
