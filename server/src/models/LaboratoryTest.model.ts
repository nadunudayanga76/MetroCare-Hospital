import mongoose, { Document, Schema } from 'mongoose';

export interface ILaboratoryTest extends Document {
  testCode: string;
  name: string;
  category: string;
  specimenType: string;
  referenceParameters: Array<{
    parameterName: string;
    unit?: string;
    normalRangeMin?: number;
    normalRangeMax?: number;
    normalText?: string;
  }>;
  price: number;
  turnaroundHours: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const laboratoryTestSchema = new Schema<ILaboratoryTest>(
  {
    testCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true, index: true },
    specimenType: { type: String, required: true, trim: true },
    referenceParameters: [
      {
        parameterName: { type: String, required: true, trim: true },
        unit: { type: String, trim: true },
        normalRangeMin: { type: Number },
        normalRangeMax: { type: Number },
        normalText: { type: String, trim: true }
      }
    ],
    price: { type: Number, required: true, min: 0 },
    turnaroundHours: { type: Number, default: 24, min: 1 },
    isActive: { type: Boolean, default: true, index: true }
  },
  { timestamps: true }
);

export const LaboratoryTestModel = mongoose.model<ILaboratoryTest>(
  'LaboratoryTest',
  laboratoryTestSchema
);
