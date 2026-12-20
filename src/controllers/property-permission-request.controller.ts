import { Request, Response } from 'express';
import Apartment from '../models/apartment.model';
import User from '../models/user.model';
import PropertyPermissionRequest from '../models/property-permission-request.model';
import { getEffectiveCompanyId, buildActorAttribution } from '../middleware/auth';

/**
 * Sub-agent creates a permission request to edit/delete a property
 * owned by the company or another sub-agent.
 */
export const createPermissionRequest = async (req: Request, res: Response) => {
  try {
    const user: any = req.user;
    if (!user || user.role !== 'company_agent') {
      return res.status(403).json({
        success: false,
        message: 'Only sub-agents need to submit property permission requests.',
      });
    }

    const { apartmentId, actionType = 'edit', reason = '' } = req.body || {};
    if (!apartmentId) {
      return res.status(400).json({ success: false, message: 'apartmentId is required' });
    }
    if (!['edit', 'delete', 'both'].includes(actionType)) {
      return res.status(400).json({ success: false, message: 'Invalid actionType' });
    }

    const companyId = getEffectiveCompanyId(user);
    const apartment: any = await Apartment.findOne({
      _id: apartmentId,
      company: companyId,
      deletedAt: null,
    }).lean();

    if (!apartment) {
      return res.status(404).json({ success: false, message: 'Property not found in your company.' });
    }

    const creatorId = String(apartment.submittedBy?.userId || apartment.company);
    if (creatorId === String(user.id)) {
      return res.status(400).json({
        success: false,
        message: 'You created this property — you already have full edit and delete access.',
      });
    }

    // Prevent duplicate pending request for same apartment + requester + overlapping action
    const existingPending = await PropertyPermissionRequest.findOne({
      apartmentId: apartment._id,
      requesterId: user.id,
      status: 'pending',
    });
    if (existingPending) {
      return res.status(409).json({
        success: false,
        message: 'You already have a pending permission request for this property.',
        data: existingPending,
      });
    }

    // Resolve owner info
    let ownerName = apartment.submittedBy?.name || '';
    let ownerRole = apartment.submittedBy?.role || 'company';
    if (!ownerName) {
      const ownerDoc = await User.findById(creatorId).select('name role').lean();
      ownerName = (ownerDoc as any)?.name || 'Company Owner';
      ownerRole = (ownerDoc as any)?.role || 'company';
    }

    const actor = await buildActorAttribution(user);
    const created = await PropertyPermissionRequest.create({
      companyId,
      apartmentId: apartment._id,
      apartmentTitle: apartment.title || 'Property',
      requesterId: user.id,
      requesterName: actor?.name || user.name || 'Sub-Agent',
      requesterEmail: actor?.email || user.email || '',
      ownerId: creatorId,
      ownerName,
      ownerRole,
      actionType,
      reason: String(reason || '').trim(),
      status: 'pending',
    });

    return res.status(201).json({
      success: true,
      message: 'Permission request sent for approval.',
      data: created,
    });
  } catch (err: any) {
    console.error('createPermissionRequest error:', err);
    return res.status(500).json({ success: false, message: 'Failed to submit permission request.' });
  }
};

/**
 * List permission requests:
 * - Company owner sees ALL requests in their company.
 * - Sub-agent sees requests they sent AND requests directed to properties they created.
 */
export const getCompanyPermissionRequests = async (req: Request, res: Response) => {
  try {
    const user: any = req.user;
    if (!user || (user.role !== 'company' && user.role !== 'company_agent')) {
      return res.status(403).json({ success: false, message: 'Company access required.' });
    }

    const companyId = getEffectiveCompanyId(user);
    const filter: any = { companyId };
    if (user.role === 'company_agent') {
      filter.$or = [{ requesterId: user.id }, { ownerId: user.id }];
    }

    const requests = await PropertyPermissionRequest.find(filter)
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();

    return res.json({ success: true, data: requests });
  } catch (err: any) {
    console.error('getCompanyPermissionRequests error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load permission requests.' });
  }
};

/**
 * Approve or Reject a permission request.
 * Allowed for: Main Company Owner OR the Sub-Agent who originally created the property (ownerId).
 */
export const decidePermissionRequest = async (req: Request, res: Response) => {
  try {
    const user: any = req.user;
    if (!user || (user.role !== 'company' && user.role !== 'company_agent')) {
      return res.status(403).json({ success: false, message: 'Company access required.' });
    }

    const { id } = req.params;
    const { status, decisionNote = '' } = req.body || {};
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be approved or rejected.' });
    }

    const companyId = getEffectiveCompanyId(user);
    const requestDoc = await PropertyPermissionRequest.findOne({ _id: id, companyId });
    if (!requestDoc) {
      return res.status(404).json({ success: false, message: 'Permission request not found.' });
    }

    const isMainOwner = user.role === 'company';
    const isPropertyCreator = String(requestDoc.ownerId) === String(user.id);
    if (!isMainOwner && !isPropertyCreator) {
      return res.status(403).json({
        success: false,
        message: 'Only the property creator or company owner can approve or reject this request.',
      });
    }

    const actor = await buildActorAttribution(user);
    requestDoc.status = status;
    requestDoc.decisionNote = String(decisionNote || '').trim();
    requestDoc.decidedBy = {
      userId: actor?.userId || user.id,
      name: actor?.name || user.name || 'Company',
      role: actor?.role || user.role,
    };
    requestDoc.decidedAt = new Date();
    await requestDoc.save();

    return res.json({
      success: true,
      message: status === 'approved' ? 'Permission approved.' : 'Permission rejected.',
      data: requestDoc,
    });
  } catch (err: any) {
    console.error('decidePermissionRequest error:', err);
    return res.status(500).json({ success: false, message: 'Failed to update permission request.' });
  }
};

/**
 * Cancel a pending request (by requester) OR revoke an approved permission (by owner/company).
 */
export const deletePermissionRequest = async (req: Request, res: Response) => {
  try {
    const user: any = req.user;
    if (!user || (user.role !== 'company' && user.role !== 'company_agent')) {
      return res.status(403).json({ success: false, message: 'Company access required.' });
    }

    const companyId = getEffectiveCompanyId(user);
    const requestDoc = await PropertyPermissionRequest.findOne({ _id: req.params.id, companyId });
    if (!requestDoc) {
      return res.status(404).json({ success: false, message: 'Permission request not found.' });
    }

    const isMainOwner = user.role === 'company';
    const isPropertyCreator = String(requestDoc.ownerId) === String(user.id);
    const isRequester = String(requestDoc.requesterId) === String(user.id);

    if (!isMainOwner && !isPropertyCreator && !isRequester) {
      return res.status(403).json({ success: false, message: 'Not authorized.' });
    }

    await PropertyPermissionRequest.deleteOne({ _id: requestDoc._id });
    return res.json({ success: true, message: 'Permission request removed.' });
  } catch (err: any) {
    console.error('deletePermissionRequest error:', err);
    return res.status(500).json({ success: false, message: 'Failed to remove permission request.' });
  }
};
