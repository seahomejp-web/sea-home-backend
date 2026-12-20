import mongoose, { Schema, Document } from 'mongoose';

export interface IPropertyPermissionRequest extends Document {
  companyId: mongoose.Types.ObjectId;
  apartmentId: mongoose.Types.ObjectId;
  apartmentTitle: string;
  requesterId: mongoose.Types.ObjectId;
  requesterName: string;
  requesterEmail: string;
  ownerId: mongoose.Types.ObjectId;
  ownerName: string;
  ownerRole: string;
  actionType: 'edit' | 'delete' | 'both';
  reason?: string;
  status: 'pending' | 'approved' | 'rejected';
  decisionNote?: string;
  decidedBy?: {
    userId?: string;
    name?: string;
    role?: string;
  };
  decidedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const PropertyPermissionRequestSchema = new Schema<IPropertyPermissionRequest>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    apartmentId: { type: Schema.Types.ObjectId, ref: 'Apartment', required: true, index: true },
    apartmentTitle: { type: String, required: true, trim: true },
    requesterId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    requesterName: { type: String, required: true, trim: true },
    requesterEmail: { type: String, default: '', trim: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    ownerName: { type: String, required: true, trim: true },
    ownerRole: { type: String, default: 'company' },
    actionType: {
      type: String,
      enum: ['edit', 'delete', 'both'],
      default: 'edit',
    },
    reason: { type: String, default: '', trim: true },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    decisionNote: { type: String, default: '', trim: true },
    decidedBy: {
      userId: { type: String },
      name: { type: String },
      role: { type: String },
    },
    decidedAt: { type: Date },
  },
  { timestamps: true }
);

PropertyPermissionRequestSchema.index({ companyId: 1, status: 1, createdAt: -1 });
PropertyPermissionRequestSchema.index({ apartmentId: 1, requesterId: 1, status: 1 });

export default mongoose.model<IPropertyPermissionRequest>(
  'PropertyPermissionRequest',
  PropertyPermissionRequestSchema
);
