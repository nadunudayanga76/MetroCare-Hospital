import mongoose, { Document, Schema, Types } from 'mongoose';
import { PAYMENT_STATUSES, PaymentStatus } from '../constants/statuses';

export interface IInvoice extends Document {
  invoiceNumber: string;
  patientId: Types.ObjectId;
  appointmentId?: Types.ObjectId | null;
  outpatientVisitId?: Types.ObjectId | null;
  admissionId?: Types.ObjectId | null;
  issueDate: Date;
  dueDate: Date;
  subtotal: number;
  discountAmount: number;
  discountReason?: string;
  taxRate: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  balanceAmount: number;
  paymentStatus: PaymentStatus;
  notes?: string;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const invoiceSchema = new Schema<IInvoice>(
  {
    invoiceNumber: { type: String, required: true, unique: true, trim: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true },
    appointmentId: { type: Schema.Types.ObjectId, ref: 'Appointment', default: null },
    outpatientVisitId: { type: Schema.Types.ObjectId, ref: 'OutpatientVisit', default: null, index: true },
    admissionId: { type: Schema.Types.ObjectId, ref: 'Admission', default: null },
    issueDate: { type: Date, default: Date.now },
    dueDate: { type: Date, required: true },
    subtotal: { type: Number, required: true, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    discountReason: { type: String, trim: true },
    taxRate: { type: Number, default: 0, min: 0 },
    taxAmount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    balanceAmount: { type: Number, required: true, min: 0 },
    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: 'Pending'
    },
    notes: { type: String, trim: true, maxlength: 1000 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true }
  },
  { timestamps: true }
);

invoiceSchema.index({ patientId: 1, issueDate: -1 });
invoiceSchema.index({ paymentStatus: 1, dueDate: 1 });

export const InvoiceModel = mongoose.model<IInvoice>('Invoice', invoiceSchema);
