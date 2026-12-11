import mongoose, { Document, Schema, Types } from 'mongoose';

export type StockMovementType =
  | 'Purchase'
  | 'Dispense'
  | 'Adjustment'
  | 'Return'
  | 'Expired'
  | 'Damaged';

export interface IStockMovement extends Document {
  medicineId: Types.ObjectId;
  movementType: StockMovementType;
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  unitPriceSnapshot?: number;
  batchNumber?: string;
  prescriptionId?: Types.ObjectId | null;
  supplierId?: Types.ObjectId | null;
  reason: string;
  performedBy: Types.ObjectId;
  createdAt: Date;
}

const stockMovementSchema = new Schema<IStockMovement>(
  {
    medicineId: { type: Schema.Types.ObjectId, ref: 'Medicine', required: true, index: true },
    movementType: {
      type: String,
      enum: ['Purchase', 'Dispense', 'Adjustment', 'Return', 'Expired', 'Damaged'],
      required: true,
      index: true
    },
    quantityDelta: { type: Number, required: true },
    previousStock: { type: Number, required: true, min: 0 },
    newStock: { type: Number, required: true, min: 0 },
    unitPriceSnapshot: { type: Number, min: 0 },
    batchNumber: { type: String, trim: true },
    prescriptionId: { type: Schema.Types.ObjectId, ref: 'Prescription', default: null },
    supplierId: { type: Schema.Types.ObjectId, ref: 'Supplier', default: null },
    reason: { type: String, required: true, trim: true, maxlength: 300 },
    performedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

stockMovementSchema.index({ createdAt: -1 });

export const StockMovementModel = mongoose.model<IStockMovement>(
  'StockMovement',
  stockMovementSchema
);
