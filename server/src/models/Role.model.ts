import mongoose, { Document, Schema, Types } from 'mongoose';
import { ROLE_CODES, RoleCode } from '../constants/roles';

export interface IRole extends Document {
  name: string;
  code: RoleCode;
  description: string;
  permissions: Types.ObjectId[];
  isSystemRole: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const roleSchema = new Schema<IRole>(
  {
    name: { type: String, required: true, unique: true, trim: true },
    code: {
      type: String,
      required: true,
      unique: true,
      enum: Object.values(ROLE_CODES)
    },
    description: { type: String, default: '' },
    permissions: [{ type: Schema.Types.ObjectId, ref: 'Permission' }],
    isSystemRole: { type: Boolean, default: true }
  },
  { timestamps: true }
);

export const RoleModel = mongoose.model<IRole>('Role', roleSchema);
