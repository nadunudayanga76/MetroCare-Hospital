import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IAvailabilitySlot {
  dayOfWeek: number; // 0 (Sun) - 6 (Sat)
  startTime: string; // "09:00"
  endTime: string; // "17:00"
  slotDurationMinutes: number;
  isAvailable: boolean;
}

export interface IDoctor extends Document {
  doctorCode: string;
  userId: Types.ObjectId;
  departmentId: Types.ObjectId;
  licenseNumber: string;
  specialization: string;
  qualifications: string[];
  experienceYears: number;
  consultationFee: number;
  bio?: string;
  availabilitySchedule: IAvailabilitySlot[];
  unavailableDates: Array<{ date: Date; reason?: string }>;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const doctorSchema = new Schema<IDoctor>(
  {
    doctorCode: { type: String, required: true, unique: true, trim: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    licenseNumber: { type: String, required: true, unique: true, trim: true },
    specialization: { type: String, required: true, trim: true, index: true },
    qualifications: { type: [String], default: [] },
    experienceYears: { type: Number, default: 0, min: 0 },
    consultationFee: { type: Number, required: true, min: 0 },
    bio: { type: String, trim: true, maxlength: 1000 },
    availabilitySchedule: {
      type: [
        {
          dayOfWeek: { type: Number, required: true, min: 0, max: 6 },
          startTime: { type: String, required: true },
          endTime: { type: String, required: true },
          slotDurationMinutes: { type: Number, default: 30, min: 10, max: 120 },
          isAvailable: { type: Boolean, default: true }
        }
      ],
      default: [
        { dayOfWeek: 1, startTime: '09:00', endTime: '17:00', slotDurationMinutes: 30, isAvailable: true },
        { dayOfWeek: 2, startTime: '09:00', endTime: '17:00', slotDurationMinutes: 30, isAvailable: true },
        { dayOfWeek: 3, startTime: '09:00', endTime: '17:00', slotDurationMinutes: 30, isAvailable: true },
        { dayOfWeek: 4, startTime: '09:00', endTime: '17:00', slotDurationMinutes: 30, isAvailable: true },
        { dayOfWeek: 5, startTime: '09:00', endTime: '17:00', slotDurationMinutes: 30, isAvailable: true }
      ]
    },
    unavailableDates: {
      type: [
        {
          date: { type: Date, required: true },
          reason: { type: String, trim: true }
        }
      ],
      default: []
    },
    isActive: { type: Boolean, default: true, index: true }
  },
  { timestamps: true }
);

export const DoctorModel = mongoose.model<IDoctor>('Doctor', doctorSchema);
