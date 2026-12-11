import mongoose, { Document, Schema, Types } from 'mongoose';
import { PRESCRIPTION_STATUSES, PrescriptionStatus } from '../constants/statuses';

export interface IPrescriptionItem {
  medicineId?: Types.ObjectId | null;
  medicineNameSnapshot: string;
  dosage: string;
  frequency: string;
  durationDays: number;
  quantityPrescribed: number;
  quantityDispensed: number;
  unitPriceSnapshot?: number;
  instructions?: string;
}

export interface IPrescription extends Document {
  prescriptionNumber: string;
  patientId: Types.ObjectId;
  doctorId: Types.ObjectId;
  medicalRecordId: Types.ObjectId;
  outpatientVisitId?: Types.ObjectId | null;
  items: IPrescriptionItem[];
  status: PrescriptionStatus;
  dispensedBy?: Types.ObjectId | null;
  dispensedAt?: Date | null;
  notes?: string;
  isBilled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const prescriptionSchema = new Schema<IPrescription>(
  {
    prescriptionNumber: { type: String, required: true, unique: true, trim: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true, index: true },
    medicalRecordId: {
      type: Schema.Types.ObjectId,
      ref: 'MedicalRecord',
      required: true,
      index: true
    },
    outpatientVisitId: {
      type: Schema.Types.ObjectId,
      ref: 'OutpatientVisit',
      default: null,
      index: true
    },
    items: [
      {
        medicineId: { type: Schema.Types.ObjectId, ref: 'Medicine', default: null },
        medicineNameSnapshot: { type: String, required: true, trim: true },
        dosage: { type: String, required: true, trim: true },
        frequency: { type: String, required: true, trim: true },
        durationDays: { type: Number, required: true, min: 1 },
        quantityPrescribed: { type: Number, required: true, min: 1 },
        quantityDispensed: { type: Number, default: 0, min: 0 },
        unitPriceSnapshot: { type: Number, min: 0 },
        instructions: { type: String, trim: true }
      }
    ],
    status: {
      type: String,
      enum: PRESCRIPTION_STATUSES,
      default: 'Pending',
      index: true
    },
    dispensedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    dispensedAt: { type: Date, default: null },
    notes: { type: String, trim: true, maxlength: 1000 },
    isBilled: { type: Boolean, default: false, index: true }
  },
  { timestamps: true }
);

export const PrescriptionModel = mongoose.model<IPrescription>('Prescription', prescriptionSchema);
