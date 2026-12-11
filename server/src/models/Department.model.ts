import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IDepartment extends Document {
  code: string;
  name: string;
  description?: string;
  headDoctorId?: Types.ObjectId | null;
  location?: string;
  contactExtension?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const departmentSchema = new Schema<IDepartment>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 20 },
    name: { type: String, required: true, unique: true, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 500 },
    headDoctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', default: null },
    location: { type: String, trim: true, maxlength: 120 },
    contactExtension: { type: String, trim: true, maxlength: 30 },
    isActive: { type: Boolean, default: true, index: true }
  },
  { timestamps: true }
);

export const DepartmentModel = mongoose.model<IDepartment>('Department', departmentSchema);
