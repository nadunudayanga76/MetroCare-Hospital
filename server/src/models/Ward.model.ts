import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IWard extends Document {
  code: string;
  name: string;
  type:
    | 'General'
    | 'ICU'
    | 'NICU'
    | 'Private'
    | 'Semi-Private'
    | 'Maternity'
    | 'Emergency'
    | 'Surgical';
  departmentId: Types.ObjectId;
  floor?: string;
  dailyRate: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const wardSchema = new Schema<IWard>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, unique: true, trim: true },
    type: {
      type: String,
      enum: [
        'General',
        'ICU',
        'NICU',
        'Private',
        'Semi-Private',
        'Maternity',
        'Emergency',
        'Surgical'
      ],
      required: true
    },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    floor: { type: String, trim: true },
    dailyRate: { type: Number, required: true, min: 0 },
    isActive: { type: Boolean, default: true, index: true }
  },
  { timestamps: true }
);

export const WardModel = mongoose.model<IWard>('Ward', wardSchema);
