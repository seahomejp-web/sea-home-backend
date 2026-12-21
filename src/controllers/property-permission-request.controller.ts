import { Request, Response } from 'express';
import Apartment from '../models/apartment.model';
import ApartmentApplication from '../models/apartment-application.model';
import VisitRequest from '../models/visit-request.model';
import HomepagePropertyRequest from '../models/homepage-property-request.model';
import User from '../models/user.model';
import Company from '../models/company.model';
import PropertyPermissionRequest, {
  PermissionResourceType,
  PermissionActionType,
} from '../models/property-permission-request.model';
import { getEffectiveCompanyId, buildActorAttribution } from '../middleware/auth';

const VALID_RESOURCE_TYPES: PermissionResourceType[] = [
  'property',
  'application',
  'visit_request',
  'property_request',
];
const VALID_ACTIONS: PermissionActionType[] = ['edit', 'delete', 'approve', 'manage', 'both'];

/**
 * Sub-agent creates a permission request to edit/approve/delete a company resource
 * owned by the company or another sub-agent.
 */
export const createPermissionRequest = async (req: Request, res: Response) => {
  try {
    const user: any = req.user;
    if (!user || user.role !== 'company_agent') {
      return res.status(403).json({
        success: false,
        message: 'Only sub-agents need to submit permission requests.',
      });
    }

    const rawResourceType = (req.body?.resourceType || 'property') as PermissionResourceType;
    const rawResourceId = String(req.body?.resourceId || req.body?.apartmentId || '').trim();
    const actionType = (req.body?.actionType || 'manage') as PermissionActionType;
    const reason = String(req.body?.reason || '').trim();

    if (!VALID_RESOURCE_TYPES.includes(rawResourceType)) {
      return res.status(400).json({ success: false, message: 'Invalid resourceType' });
    }
    if (!rawResourceId) {
      return res.status(400).json({ success: false, message: 'resourceId is required' });
    }
    if (!VALID_ACTIONS.includes(actionType)) {
      return res.status(400).json({ success: false, message: 'Invalid actionType' });
    }

    const companyId = getEffectiveCompanyId(user);
    let resourceTitle = 'Record';
    let ownerId = companyId;
    let ownerName = '';
    let ownerRole = 'company';
    let apartmentId: any = undefined;

    if (rawResourceType === 'property') {
      const apartment: any = await Apartment.findOne({
        _id: rawResourceId,
        company: companyId,
        deletedAt: null,
      }).lean();
      if (!apartment) {
        return res.status(404).json({ success: false, message: 'Property not found in your company.' });
      }
      resourceTitle = apartment.title || 'Property';
      apartmentId = apartment._id;
      ownerId = String(apartment.submittedBy?.userId || apartment.company);
      ownerName = apartment.submittedBy?.name || '';
      ownerRole = apartment.submittedBy?.role || 'company';
    } else if (rawResourceType === 'application') {
      const app: any = await ApartmentApplication.findById(rawResourceId)
        .populate('apartment', 'title company submittedBy')
        .lean();
      if (!app || String(app.apartment?.company) !== companyId) {
        return res.status(404).json({ success: false, message: 'Application not found in your company.' });
      }
      resourceTitle = `${app.applicationId || 'Application'} — ${app.apartment?.title || 'Property'}`;
      apartmentId = app.apartment?._id;
      const creator = app.submittedBy?.userId ? app.submittedBy : app.apartment?.submittedBy;
      ownerId = String(creator?.userId || companyId);
      ownerName = creator?.name || '';
      ownerRole = creator?.role || 'company';
    } else if (rawResourceType === 'visit_request') {
      const vr: any = await VisitRequest.findOne({ _id: rawResourceId, deletedAt: null })
        .populate('apartmentId', 'title company submittedBy')
        .lean();
      if (!vr || String(vr.companyId || vr.apartmentId?.company) !== companyId) {
        return res.status(404).json({ success: false, message: 'Visit request not found in your company.' });
      }
      resourceTitle = `Visit: ${vr.apartmentTitle || vr.apartmentId?.title || 'Property'} (${vr.userName || 'Visitor'})`;
      apartmentId = vr.apartmentId?._id || vr.apartmentId;
      const creator = vr.submittedBy?.userId ? vr.submittedBy : vr.apartmentId?.submittedBy;
      ownerId = String(creator?.userId || companyId);
      ownerName = creator?.name || '';
      ownerRole = creator?.role || 'company';
    } else if (rawResourceType === 'property_request') {
      const pr: any = await HomepagePropertyRequest.findById(rawResourceId).lean();
      if (!pr) {
        return res.status(404).json({ success: false, message: 'Property request not found.' });
      }
      resourceTitle = `Property Request — ${pr.customerName || 'Customer'}`;
      ownerId = String(pr.submittedBy?.userId || companyId);
      ownerName = pr.submittedBy?.name || '';
      ownerRole = pr.submittedBy?.role || 'company';
    }

    if (String(ownerId) === String(user.id)) {
      return res.status(400).json({
        success: false,
        message: 'You already own this record and have full access.',
      });
    }

    // Prevent duplicate pending request for same resource + requester
    const existingPending = await PropertyPermissionRequest.findOne({
      companyId,
      requesterId: user.id,
      status: 'pending',
      $or: [
        { resourceType: rawResourceType, resourceId: rawResourceId },
        ...(rawResourceType === 'property' ? [{ apartmentId: rawResourceId }] : []),
      ],
    });
    if (existingPending) {
      return res.status(409).json({
        success: false,
        message: 'You already have a pending permission request for this record.',
        data: existingPending,
      });
    }

    const [ownerDoc, companyUserDoc, companyDoc] = await Promise.all([
      User.findById(ownerId).select('name email role').lean().catch(() => null),
      User.findById(companyId).select('name email').lean().catch(() => null),
      Company.findOne({ user: companyId }).select('name email').lean().catch(() => null),
    ]);
    if (!ownerName) {
      ownerName = (ownerDoc as any)?.name || 'Company Owner';
      ownerRole = (ownerDoc as any)?.role || 'company';
    }
    const ownerEmail = String((ownerDoc as any)?.email || '').trim();
    const companyEmail = String((companyDoc as any)?.email || (companyUserDoc as any)?.email || '').trim();
    const companyName = String((companyDoc as any)?.name || (companyUserDoc as any)?.name || 'Company').trim();

    const actor = await buildActorAttribution(user);
    const created = await PropertyPermissionRequest.create({
      companyId,
      resourceType: rawResourceType,
      resourceId: rawResourceId,
      resourceTitle,
      ...(apartmentId ? { apartmentId, apartmentTitle: resourceTitle } : {}),
      requesterId: user.id,
      requesterName: actor?.name || user.name || 'Sub-Agent',
      requesterEmail: actor?.email || user.email || '',
      ownerId,
      ownerName,
      ownerRole,
      actionType,
      reason,
      status: 'pending',
    });

    return res.status(201).json({
      success: true,
      message: 'Permission request sent for approval.',
      data: created,
      emailTargets: {
        ownerEmail,
        ownerName,
        companyEmail,
        companyName,
      },
    });
  } catch (err: any) {
    console.error('createPermissionRequest error:', err);
    return res.status(500).json({ success: false, message: 'Failed to submit permission request.' });
  }
};

/**
 * List permission requests:
 * - Company owner sees ALL requests in their company.
 * - Sub-agent sees requests they sent AND requests directed to records they own.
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
      .limit(300)
      .lean();

    // Normalize legacy records that only had apartmentId/apartmentTitle
    const normalized = requests.map((r: any) => ({
      ...r,
      resourceType: r.resourceType || 'property',
      resourceId: r.resourceId || r.apartmentId,
      resourceTitle: r.resourceTitle || r.apartmentTitle || 'Property',
    }));

    return res.json({ success: true, data: normalized });
  } catch (err: any) {
    console.error('getCompanyPermissionRequests error:', err);
    return res.status(500).json({ success: false, message: 'Failed to load permission requests.' });
  }
};

/**
 * Approve or Reject a permission request.
 * Allowed for: Main Company Owner OR the record creator (ownerId).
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
    const isRecordOwner = String(requestDoc.ownerId) === String(user.id);
    if (!isMainOwner && !isRecordOwner) {
      return res.status(403).json({
        success: false,
        message: 'Only the record owner or company owner can approve or reject this request.',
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

    const [companyUserDoc, companyDoc] = await Promise.all([
      User.findById(companyId).select('name email').lean().catch(() => null),
      Company.findOne({ user: companyId }).select('name email').lean().catch(() => null),
    ]);
    const companyEmail = String((companyDoc as any)?.email || (companyUserDoc as any)?.email || '').trim();
    const companyName = String((companyDoc as any)?.name || (companyUserDoc as any)?.name || 'Company').trim();

    return res.json({
      success: true,
      message: status === 'approved' ? 'Permission approved.' : 'Permission rejected.',
      data: requestDoc,
      emailTargets: {
        requesterEmail: requestDoc.requesterEmail || '',
        companyEmail,
        companyName,
      },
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
    const isRecordOwner = String(requestDoc.ownerId) === String(user.id);
    const isRequester = String(requestDoc.requesterId) === String(user.id);

    if (!isMainOwner && !isRecordOwner && !isRequester) {
      return res.status(403).json({ success: false, message: 'Not authorized.' });
    }

    await PropertyPermissionRequest.deleteOne({ _id: requestDoc._id });
    return res.json({ success: true, message: 'Permission request removed.' });
  } catch (err: any) {
    console.error('deletePermissionRequest error:', err);
    return res.status(500).json({ success: false, message: 'Failed to remove permission request.' });
  }
};
