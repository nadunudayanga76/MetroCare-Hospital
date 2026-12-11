import mongoose, { Document, Schema, Types } from 'mongoose';

export type ChargeType = 'Consultation' | 'Laboratory' | 'Pharmacy' | 'Admission' | 'Other';

export interface IInvoiceItem extends Document {
  invoiceId: Types.ObjectId;
  chargeType: ChargeType;
  referenceModel?: 'Appointment' | 'LabRequest' | 'Prescription' | 'Admission' | 'Manual';
  referenceId?: Types.ObjectId | null;
  description: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  createdAt: Date;
  updatedAt: Date;
}

const invoiceItemSchema = new Schema<IInvoiceItem>(
  {
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', required: true, index: true },
    chargeType: {
      type: String,
      enum: ['Consultation', 'Laboratory', 'Pharmacy', 'Admission', 'Other'],
      required: true
    },
    referenceModel: {
      type: String,
      enum: ['Appointment', 'LabRequest', 'Prescription', 'Admission', 'Manual'],
      default: 'Manual'
    },
    referenceId: { type: Schema.Types.ObjectId, default: null },
    description: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 }
  },
  { timestamps: true }
);

export const InvoiceItemModel = mongoose.model<IInvoiceItem>('InvoiceItem', invoiceItemSchema);
