import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IOutpatientVisit extends Document {
  visitNumber: string;
  patientId: Types.ObjectId;
  doctorId: Types.ObjectId;
  departmentId: Types.ObjectId;
  appointmentId?: Types.ObjectId | null;
  visitDate: Date;
  chiefComplaint?: string;
  triageVitals?: {
    bloodPressure?: string;
    heartRate?: number;
    temperatureC?: number;
    respiratoryRate?: number;
    spo2?: number;
    weightKg?: number;
  };
  status: 'Waiting' | 'In Consultation' | 'Completed' | 'Cancelled';
  registeredBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const outpatientVisitSchema = new Schema<IOutpatientVisit>(
  {
    visitNumber: { type: String, required: true, unique: true, trim: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', required: true },
    appointmentId: { type: Schema.Types.ObjectId, ref: 'Appointment', default: null },
    visitDate: { type: Date, default: Date.now, index: true },
    chiefComplaint: { type: String, trim: true, maxlength: 500 },
    triageVitals: {
      bloodPressure: { type: String, trim: true },
      heartRate: { type: Number },
      temperatureC: { type: Number },
      respiratoryRate: { type: Number },
      spo2: { type: Number },
      weightKg: { type: Number }
    },
    status: {
      type: String,
      enum: ['Waiting', 'In Consultation', 'Completed', 'Cancelled'],
      default: 'Waiting',
      index: true
    },
    registeredBy: { type: Schema.Types.ObjectId, ref: 'User', required: true }
  },
  { timestamps: true }
);

export const OutpatientVisitModel = mongoose.model<IOutpatientVisit>(
  'OutpatientVisit',
  outpatientVisitSchema
);
