import { Request, Response } from 'express';
import ActivityLog from '../models/activity-log.model';
import { getEffectiveCompanyId } from '../middleware/auth';

export const getMyActivityLogs = async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const userId = user?.id || user?.userId || user?._id;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const logs = await ActivityLog.find({
      $or: [{ actorId: userId }, { targetUserId: userId }],
    })
      .sort({ createdAt: -1 })
      .limit(250)
      .lean();

    return res.json({ success: true, data: logs });
  } catch (err: any) {
    console.error('getMyActivityLogs error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load activity logs' });
  }
};

export const getCompanyActivityLogs = async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const userId = user?.id || user?.userId || user?._id;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });
    if (user.role !== 'company' && user.role !== 'company_agent' && user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Company access required' });
    }

    const companyId = getEffectiveCompanyId(user) || userId;
    const logs = await ActivityLog.find({
      $or: [{ actorId: companyId }, { actorId: userId }, { targetCompanyId: companyId }],
    })
      .sort({ createdAt: -1 })
      .limit(250)
      .lean();

    return res.json({ success: true, data: logs });
  } catch (err: any) {
    console.error('getCompanyActivityLogs error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load company activity logs' });
  }
};
