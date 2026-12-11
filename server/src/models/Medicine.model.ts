import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IMedicine extends Document {
  sku: string;
  name: string;
  genericName: string;
  categoryId: Types.ObjectId;
  supplierId: Types.ObjectId;
  dosageForm:
    | 'Tablet'
    | 'Capsule'
    | 'Syrup'
    | 'Injection'
    | 'Ointment'
    | 'Drops'
    | 'Inhaler'
    | 'IV Fluid'
    | 'Other';
  strength: string;
  batchNumber: string;
  expiryDate: Date;
  unitPrice: number;
  stockQuantity: number;
  reorderLevel: number;
  storageConditions?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const medicineSchema = new Schema<IMedicine>(
  {
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true, index: true },
    genericName: { type: String, required: true, trim: true, index: true },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: 'MedicineCategory',
      required: true,
      index: true
    },
    supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier', required: true },
    dosageForm: {
      type: String,
      enum: [
        'Tablet',
        'Capsule',
        'Syrup',
        'Injection',
        'Ointment',
        'Drops',
        'Inhaler',
        'IV Fluid',
        'Other'
      ],
      default: 'Tablet'
    },
    strength: { type: String, required: true, trim: true },
    batchNumber: { type: String, required: true, trim: true },
    expiryDate: { type: Date, required: true },
    unitPrice: { type: Number, required: true, min: 0 },
    stockQuantity: { type: Number, required: true, min: 0, default: 0 },
    reorderLevel: { type: Number, required: true, min: 0, default: 20 },
    storageConditions: { type: String, trim: true },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

medicineSchema.index({ expiryDate: 1, isActive: 1 });
medicineSchema.index({ stockQuantity: 1, reorderLevel: 1 });

export const MedicineModel = mongoose.model<IMedicine>('Medicine', medicineSchema);
