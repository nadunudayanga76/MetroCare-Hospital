import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IEmployee extends Document {
  employeeCode: string;
  userId?: Types.ObjectId | null;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  departmentId: Types.ObjectId;
  jobTitle: string;
  employmentType: 'Full-Time' | 'Part-Time' | 'Contract' | 'On-Call';
  hireDate: Date;
  status: 'Active' | 'On Leave' | 'Suspended' | 'Terminated';
  emergencyContact?: {
    name?: string;
    relationship?: string;
    phone?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const employeeSchema = new Schema<IEmployee>(
  {
    employeeCode: { type: String, required: true, unique: true, trim: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', sparse: true, unique: true },
    firstName: { type: String, required: true, trim: true, maxlength: 80 },
    lastName: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    jobTitle: { type: String, required: true, trim: true, maxlength: 100 },
    employmentType: {
      type: String,
      enum: ['Full-Time', 'Part-Time', 'Contract', 'On-Call'],
      default: 'Full-Time'
    },
    hireDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ['Active', 'On Leave', 'Suspended', 'Terminated'],
      default: 'Active',
      index: true
    },
    emergencyContact: {
      name: String,
      relationship: String,
      phone: String
    }
  },
  { timestamps: true }
);

export const EmployeeModel = mongoose.model<IEmployee>('Employee', employeeSchema);
