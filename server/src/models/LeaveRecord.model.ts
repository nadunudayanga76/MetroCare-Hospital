import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ILeaveRecord extends Document {
  employeeId: Types.ObjectId;
  leaveType: 'Annual' | 'Sick' | 'Emergency' | 'Maternity' | 'Paternity' | 'Unpaid';
  startDate: Date;
  endDate: Date;
  totalDays: number;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Cancelled';
  reviewedBy?: Types.ObjectId | null;
  reviewedAt?: Date | null;
  reviewComment?: string;
  createdAt: Date;
  updatedAt: Date;
}

const leaveRecordSchema = new Schema<ILeaveRecord>(
  {
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true, index: true },
    leaveType: {
      type: String,
      enum: ['Annual', 'Sick', 'Emergency', 'Maternity', 'Paternity', 'Unpaid'],
      required: true
    },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    totalDays: { type: Number, required: true, min: 0.5 },
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    status: {
      type: String,
      enum: ['Pending', 'Approved', 'Rejected', 'Cancelled'],
      default: 'Pending',
      index: true
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    reviewComment: { type: String, trim: true, maxlength: 300 }
  },
  { timestamps: true }
);

export const LeaveRecordModel = mongoose.model<ILeaveRecord>('LeaveRecord', leaveRecordSchema);
