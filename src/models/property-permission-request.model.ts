import mongoose, { Schema, Document } from 'mongoose';

export type PermissionResourceType =
  | 'property'
  | 'application'
  | 'visit_request'
  | 'property_request';

export type PermissionActionType = 'edit' | 'delete' | 'approve' | 'manage' | 'both';

export interface IPropertyPermissionRequest extends Document {
  companyId: mongoose.Types.ObjectId;
  resourceType: PermissionResourceType;
  resourceId: mongoose.Types.ObjectId;
  resourceTitle: string;
  apartmentId?: mongoose.Types.ObjectId;
  apartmentTitle?: string;
  requesterId: mongoose.Types.ObjectId;
  requesterName: string;
  requesterEmail: string;
  ownerId: mongoose.Types.ObjectId;
  ownerName: string;
  ownerRole: string;
  actionType: PermissionActionType;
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
    resourceType: {
      type: String,
      enum: ['property', 'application', 'visit_request', 'property_request'],
      default: 'property',
      index: true,
    },
    resourceId: { type: Schema.Types.ObjectId, required: true, index: true },
    resourceTitle: { type: String, required: true, trim: true },
    apartmentId: { type: Schema.Types.ObjectId, ref: 'Apartment', index: true },
    apartmentTitle: { type: String, trim: true },
    requesterId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    requesterName: { type: String, required: true, trim: true },
    requesterEmail: { type: String, default: '', trim: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    ownerName: { type: String, required: true, trim: true },
    ownerRole: { type: String, default: 'company' },
    actionType: {
      type: String,
      enum: ['edit', 'delete', 'approve', 'manage', 'both'],
      default: 'manage',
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
PropertyPermissionRequestSchema.index({ companyId: 1, resourceType: 1, resourceId: 1, requesterId: 1, status: 1 });
PropertyPermissionRequestSchema.index({ apartmentId: 1, requesterId: 1, status: 1 });

export default mongoose.model<IPropertyPermissionRequest>(
  'PropertyPermissionRequest',
  PropertyPermissionRequestSchema
);
