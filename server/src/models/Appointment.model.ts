import mongoose, { Document, Schema, Types } from 'mongoose';
import { APPOINTMENT_STATUSES, AppointmentStatus } from '../constants/statuses';

export interface IAppointment extends Document {
  appointmentNumber: string;
  patientId: Types.ObjectId;
  doctorId: Types.ObjectId;
  departmentId: Types.ObjectId;
  scheduledStart: Date;
  scheduledEnd: Date;
  visitType: 'Consultation' | 'Follow-Up' | 'Emergency' | 'Procedure';
  reason: string;
  status: AppointmentStatus;
  statusHistory: Array<{
    status: AppointmentStatus;
    changedBy: Types.ObjectId;
    changedAt: Date;
    note?: string;
  }>;
  cancellationReason?: string;
  consultationFeeSnapshot: number;
  isBilled: boolean;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const appointmentSchema = new Schema<IAppointment>(
  {
    appointmentNumber: { type: String, required: true, unique: true, trim: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    scheduledStart: { type: Date, required: true, index: true },
    scheduledEnd: { type: Date, required: true },
    visitType: {
      type: String,
      enum: ['Consultation', 'Follow-Up', 'Emergency', 'Procedure'],
      default: 'Consultation'
    },
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    status: {
      type: String,
      enum: APPOINTMENT_STATUSES,
      default: 'Scheduled',
      index: true
    },
    statusHistory: [
      {
        status: { type: String, enum: APPOINTMENT_STATUSES, required: true },
        changedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        changedAt: { type: Date, default: Date.now },
        note: { type: String, trim: true }
      }
    ],
    cancellationReason: { type: String, trim: true },
    consultationFeeSnapshot: { type: Number, required: true, min: 0 },
    isBilled: { type: Boolean, default: false, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true }
  },
  { timestamps: true }
);

appointmentSchema.index({ doctorId: 1, scheduledStart: 1, scheduledEnd: 1 });
appointmentSchema.index({ patientId: 1, scheduledStart: -1 });
appointmentSchema.index({ status: 1, scheduledStart: 1 });

export const AppointmentModel = mongoose.model<IAppointment>('Appointment', appointmentSchema);
