import mongoose, { Document, Schema, Types } from 'mongoose';
import { PATIENT_STATUSES, PatientStatus } from '../constants/statuses';

export interface IPatient extends Document {
  patientId: string;
  userId?: Types.ObjectId | null;
  firstName: string;
  lastName: string;
  dateOfBirth: Date;
  gender: 'Male' | 'Female' | 'Other';
  bloodGroup: 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-' | 'Unknown';
  contactNumber: string;
  email?: string;
  address: {
    street?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  };
  emergencyContact: {
    name: string;
    relationship: string;
    phone: string;
  };
  medicalOverview: {
    allergies: string[];
    chronicConditions: string[];
    notes?: string;
  };
  status: PatientStatus;
  registrationDate: Date;
  registeredBy: Types.ObjectId;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const patientSchema = new Schema<IPatient>(
  {
    patientId: { type: String, required: true, unique: true, trim: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', unique: true, sparse: true },
    firstName: { type: String, required: true, trim: true, maxlength: 80 },
    lastName: { type: String, required: true, trim: true, maxlength: 80 },
    dateOfBirth: { type: Date, required: true },
    gender: { type: String, enum: ['Male', 'Female', 'Other'], required: true },
    bloodGroup: {
      type: String,
      enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'],
      default: 'Unknown'
    },
    contactNumber: { type: String, required: true, trim: true, index: true },
    email: { type: String, lowercase: true, trim: true, sparse: true, index: true },
    address: {
      street: { type: String, trim: true },
      city: { type: String, trim: true },
      state: { type: String, trim: true },
      postalCode: { type: String, trim: true },
      country: { type: String, trim: true }
    },
    emergencyContact: {
      name: { type: String, required: true, trim: true },
      relationship: { type: String, required: true, trim: true },
      phone: { type: String, required: true, trim: true }
    },
    medicalOverview: {
      allergies: { type: [String], default: [] },
      chronicConditions: { type: [String], default: [] },
      notes: { type: String, trim: true }
    },
    status: {
      type: String,
      enum: PATIENT_STATUSES,
      default: 'Active',
      index: true
    },
    registrationDate: { type: Date, default: Date.now },
    registeredBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    isDeleted: { type: Boolean, default: false, index: true }
  },
  { timestamps: true }
);

patientSchema.index({ lastName: 1, firstName: 1 });
patientSchema.index({ status: 1, isDeleted: 1 });

export const PatientModel = mongoose.model<IPatient>('Patient', patientSchema);
