import mongoose, { Document, Schema, Types } from 'mongoose';
import { PAYMENT_METHODS, PaymentMethod } from '../constants/statuses';

export interface IPayment extends Document {
  receiptNumber: string;
  invoiceId: Types.ObjectId;
  patientId: Types.ObjectId;
  amount: number;
  type: 'Payment' | 'Refund';
  paymentMethod: PaymentMethod;
  transactionReference?: string;
  paymentDate: Date;
  notes?: string;
  recordedBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    receiptNumber: { type: String, required: true, unique: true, trim: true },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', required: true },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    amount: { type: Number, required: true, min: 0.01 },
    type: { type: String, enum: ['Payment', 'Refund'], default: 'Payment' },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, required: true },
    transactionReference: { type: String, trim: true },
    paymentDate: { type: Date, default: Date.now },
    notes: { type: String, trim: true, maxlength: 500 },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true }
  },
  { timestamps: true }
);

paymentSchema.index({ invoiceId: 1, paymentDate: -1 });
paymentSchema.index({ paymentDate: -1, type: 1 });

export const PaymentModel = mongoose.model<IPayment>('Payment', paymentSchema);
