import mongoose, { Document, Schema } from 'mongoose';
import { PermissionKey } from '../constants/permissions';

export interface IPermission extends Document {
  key: PermissionKey;
  module: string;
  description: string;
  createdAt: Date;
  updatedAt: Date;
}

const permissionSchema = new Schema<IPermission>(
  {
    key: { type: String, required: true, unique: true, trim: true },
    module: { type: String, required: true, index: true, trim: true },
    description: { type: String, default: '' }
  },
  { timestamps: true }
);

export const PermissionModel = mongoose.model<IPermission>('Permission', permissionSchema);
