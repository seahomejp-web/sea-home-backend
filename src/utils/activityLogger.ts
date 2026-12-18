import mongoose from 'mongoose';
import ActivityLog from '../models/activity-log.model';

export interface LogActivityParams {
  actorId?: string | mongoose.Types.ObjectId;
  actorRole?: string;
  actorName?: string;
  targetUserId?: string | mongoose.Types.ObjectId;
  targetCompanyId?: string | mongoose.Types.ObjectId;
  category: 'auth' | 'application' | 'visit' | 'property_request' | 'property' | 'favorite' | 'system';
  action: string;
  title: string;
  description: string;
  referenceId?: string;
  propertyTitle?: string;
  metadata?: Record<string, any>;
}

const toObjectId = (val?: string | mongoose.Types.ObjectId) => {
  if (!val) return undefined;
  const s = String(val);
  return mongoose.Types.ObjectId.isValid(s) ? new mongoose.Types.ObjectId(s) : undefined;
};

export const logActivity = async (params: LogActivityParams): Promise<void> => {
  try {
    await ActivityLog.create({
      actorId: toObjectId(params.actorId),
      actorRole: params.actorRole,
      actorName: params.actorName,
      targetUserId: toObjectId(params.targetUserId),
      targetCompanyId: toObjectId(params.targetCompanyId),
      category: params.category,
      action: params.action,
      title: params.title,
      description: params.description,
      referenceId: params.referenceId,
      propertyTitle: params.propertyTitle,
      metadata: params.metadata || {},
    });
  } catch (err) {
    console.warn('ActivityLog write failed (non-fatal):', err);
  }
};
