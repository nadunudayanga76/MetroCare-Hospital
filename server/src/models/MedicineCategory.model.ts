import mongoose, { Document, Schema } from 'mongoose';

export interface IMedicineCategory extends Document {
  name: string;
  description?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const medicineCategorySchema = new Schema<IMedicineCategory>(
  {
    name: { type: String, required: true, unique: true, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 300 },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

export const MedicineCategoryModel = mongoose.model<IMedicineCategory>(
  'MedicineCategory',
  medicineCategorySchema
);
