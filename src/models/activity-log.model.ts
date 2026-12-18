import mongoose, { Schema, Document } from 'mongoose';

export interface IActivityLog extends Document {
  actorId?: mongoose.Types.ObjectId;
  actorRole?: string;
  actorName?: string;
  targetUserId?: mongoose.Types.ObjectId;
  targetCompanyId?: mongoose.Types.ObjectId;
  category: 'auth' | 'application' | 'visit' | 'property_request' | 'property' | 'favorite' | 'system';
  action: string;
  title: string;
  description: string;
  referenceId?: string;
  propertyTitle?: string;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

const ActivityLogSchema = new Schema<IActivityLog>(
  {
    actorId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    actorRole: { type: String, trim: true },
    actorName: { type: String, trim: true },
    targetUserId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    targetCompanyId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    category: {
      type: String,
      enum: ['auth', 'application', 'visit', 'property_request', 'property', 'favorite', 'system'],
      default: 'system',
      index: true,
    },
    action: { type: String, required: true, trim: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    referenceId: { type: String, trim: true, index: true },
    propertyTitle: { type: String, trim: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

ActivityLogSchema.index({ targetUserId: 1, createdAt: -1 });
ActivityLogSchema.index({ targetCompanyId: 1, createdAt: -1 });

export default mongoose.model<IActivityLog>('ActivityLog', ActivityLogSchema);
