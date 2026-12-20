import { Request, Response } from 'express';
import ApartmentApplication from '../models/apartment-application.model';
import Apartment from '../models/apartment.model';
import User from '../models/user.model';
import Company from '../models/company.model';
import Notification from '../models/notification.model';
import { logActivity } from '../utils/activityLogger';
import { getEffectiveCompanyId, buildActorAttribution } from '../middleware/auth';
import { checkSubAgentResourceAccess } from '../utils/subAgentPermission';

const resolveCompanyContact = async (apartment: any) => {
  const companyUserId = apartment?.company?._id || apartment?.company;
  let companyName = apartment?.agentName || apartment?.propertyOwnerCompany || 'Property Company';
  let companyEmail = apartment?.contactEmail || '';
  if (companyUserId) {
    const [cUser, cDoc] = await Promise.all([
      User.findById(companyUserId).select('name email').lean().catch(() => null),
      Company.findOne({ user: companyUserId }).select('name email').lean().catch(() => null),
    ]);
    companyName = (cDoc as any)?.name || (cUser as any)?.name || companyName;
    companyEmail = companyEmail || (cDoc as any)?.email || (cUser as any)?.email || '';
  }
  return { companyName, companyEmail, companyUserId: companyUserId ? String(companyUserId) : '' };
};

export const createApartmentApplication = async (req: Request, res: Response) => {
  try {
    const reqUser = (req as any).user;
    const reqUserId = reqUser?.id || reqUser?.userId || reqUser?._id;
    if (!reqUserId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const { apartmentId, targetUserId, unitNumber, unit, roomNumber, country, visaCategory, statusDetails, personalInfo, employmentInfo, emergencyContactJapan, emergencyContactHomeCountry, documents } = req.body;
    if (!apartmentId) {
      return res.status(400).json({ success: false, message: 'Property ID is required.' });
    }

    const isCompanyOrAdmin = reqUser?.role === 'company' || reqUser?.role === 'company_agent' || reqUser?.role === 'admin';
    if (reqUser?.role && reqUser.role !== 'user' && !isCompanyOrAdmin) {
      return res.status(403).json({ success: false, message: 'Only User or Company accounts can submit applications.' });
    }

    let userId = reqUserId;
    if (isCompanyOrAdmin) {
      if (!targetUserId) {
        return res.status(400).json({ success: false, message: 'Please select a user for this application.' });
      }
      const targetUser: any = await User.findById(targetUserId).select('_id role name email').lean();
      if (!targetUser) {
        return res.status(404).json({ success: false, message: 'Selected user not found.' });
      }
      userId = String(targetUser._id);
    }

    // Validate required core personal & emergency contact fields
    const pInfo = personalInfo || {};
    const ecLocal = emergencyContactJapan || {};
    const ecHome = emergencyContactHomeCountry || {};
    const requiredChecks: Array<[string, any]> = [
      ['First Name', pInfo.firstName],
      ['Last Name', pInfo.lastName],
      ['Date of Birth', pInfo.dateOfBirth],
      ['Marital Status', pInfo.maritalStatus],
      ['Email Address', pInfo.email],
      ['Phone Number', pInfo.phone],
      ['Current Address', pInfo.currentAddress],
      ['Local Emergency Contact Name', ecLocal.name],
      ['Local Emergency Contact Phone', ecLocal.phone],
      ['Local Emergency Contact Address', ecLocal.address],
      ['Home Country Emergency Contact Name', ecHome.name],
      ['Home Country Emergency Contact Phone', ecHome.phone],
      ['Home Country Emergency Contact Address', ecHome.address],
    ];
    const missingRequired = requiredChecks
      .filter(([, val]) => val === undefined || val === null || String(val).trim() === '')
      .map(([label]) => label);
    if (missingRequired.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Missing required fields: ${missingRequired.join(', ')}`,
      });
    }

    const apartment = await Apartment.findById(apartmentId);
    if (!apartment || apartment.deletedAt) {
      return res.status(404).json({ success: false, message: 'Apartment not found' });
    }
    if (reqUser?.role === 'company' || reqUser?.role === 'company_agent') {
      const aptCompanyId = String((apartment as any)?.company?._id || (apartment as any)?.company || '');
      if (aptCompanyId !== getEffectiveCompanyId(reqUser)) {
        return res.status(403).json({ success: false, message: 'You can only create applications for your own listed properties.' });
      }
    }
    if ((apartment as any).status === 'sold') {
      return res.status(400).json({ success: false, message: 'This property has already been sold.' });
    }

    const rawUnit = unitNumber ?? unit ?? roomNumber ?? personalInfo?.unitNumber ?? '';
    const apartmentUnits: any[] = Array.isArray((apartment as any).units) ? (apartment as any).units : [];
    let cleanUnit = rawUnit ? String(rawUnit).trim() : '';
    let matchedUnit: any = null;

    if (!cleanUnit && apartmentUnits.length > 0) {
      const firstAvail = apartmentUnits.find((u: any) => u.status !== 'sold' && u.status !== 'rented');
      if (firstAvail?.unitNumber) {
        cleanUnit = String(firstAvail.unitNumber).trim();
      }
    }

    if (cleanUnit && apartmentUnits.length > 0) {
      matchedUnit = apartmentUnits.find((u: any) => String(u.unitNumber).trim() === cleanUnit);
      if (!matchedUnit) {
        return res.status(400).json({ success: false, message: `Room ${cleanUnit} was not found in this property.` });
      }
      if (matchedUnit.status === 'sold' || matchedUnit.status === 'rented') {
        return res.status(400).json({ success: false, message: `Room ${cleanUnit} is already sold out.` });
      }
    }

    // Prevent duplicate active application by the same user for the same property/unit
    const dupFilter: any = {
      user: userId,
      apartment: apartmentId,
      status: { $nin: ['withdrawn', 'rejected'] },
    };
    if (cleanUnit) dupFilter.unitNumber = cleanUnit;
    const existing = await ApartmentApplication.findOne(dupFilter).lean();
    if (existing) {
      return res.status(400).json({
        success: false,
        message: cleanUnit
          ? `You have already applied for Room ${cleanUnit} of this property.`
          : 'You have already applied for this property.',
      });
    }

    const resolvedCountry = String(country || personalInfo?.country || '').trim();
    const newId = new (ApartmentApplication.db.base.Types.ObjectId)();
    const shortCode = newId.toString().slice(-8).toUpperCase();
    const actorAttr = await buildActorAttribution(reqUser);
    const application = await ApartmentApplication.create({
      _id: newId,
      applicationId: `APP-${shortCode}`,
      trackingId: `TRK-${shortCode}`,
      orderId: `ORD-${shortCode}`,
      user: userId,
      apartment: apartmentId,
      ...(actorAttr ? { submittedBy: actorAttr, lastUpdatedBy: actorAttr } : {}),
      ...(cleanUnit ? { unitNumber: cleanUnit } : {}),
      ...(matchedUnit ? {
        unitRent: matchedUnit.rent ?? matchedUnit.price ?? (apartment as any).rent,
        unitLayout: matchedUnit.layout || (apartment as any).layout,
        unitFloor: matchedUnit.floor !== undefined ? String(matchedUnit.floor) : undefined,
        unitSize: matchedUnit.size ?? matchedUnit.area,
      } : {}),
      ...(resolvedCountry ? { country: resolvedCountry } : {}),
      ...(visaCategory ? { visaCategory: String(visaCategory).trim() } : {}),
      statusDetails: statusDetails || employmentInfo || {},
      personalInfo: personalInfo || {},
      employmentInfo: employmentInfo || statusDetails || {},
      emergencyContactJapan: emergencyContactJapan || {},
      emergencyContactHomeCountry: emergencyContactHomeCountry || {},
      documents: documents || {},
      status: 'pending'
    });

    await logActivity({
      actorId: reqUserId,
      actorRole: reqUser?.role || 'user',
      actorName: isCompanyOrAdmin
        ? (reqUser?.name || 'Company')
        : (`${personalInfo?.firstName || ''} ${personalInfo?.lastName || ''}`.trim() || 'User'),
      targetUserId: userId,
      targetCompanyId: (apartment as any)?.company?._id || (apartment as any)?.company,
      category: 'application',
      action: 'created',
      title: isCompanyOrAdmin ? 'Property Application Created by Company' : 'Property Application Submitted',
      description: `${isCompanyOrAdmin ? 'Company created' : 'Submitted'} application (APP-${shortCode}) for ${(apartment as any)?.title || 'Property'}${cleanUnit ? ` (Room ${cleanUnit})` : ''}.`,
      referenceId: `APP-${shortCode}`,
      propertyTitle: (apartment as any)?.title || '',
    });

    const applicantDoc = await User.findById(userId).select('name email').lean().catch(() => null);
    const userName =
      `${personalInfo?.firstName || ''} ${personalInfo?.lastName || ''}`.trim() ||
      (applicantDoc as any)?.name ||
      'Applicant';
    const userEmail = personalInfo?.email || (applicantDoc as any)?.email || '';
    const { companyName, companyEmail, companyUserId } = await resolveCompanyContact(apartment);

    // Create in-app notification for the company owner
    if (companyUserId) {
      Notification.create({
        userId: companyUserId,
        title: 'New Property Application',
        message: `${userName} applied for ${apartment.title}${cleanUnit ? ` (Room ${cleanUnit})` : ''}`,
        type: 'application',
        category: 'application',
        priority: 'high',
        status: 'unread',
      }).catch(() => {});
    }

    return res.status(201).json({
      success: true,
      message: 'Application submitted successfully',
      data: application,
      notifications: {
        userName,
        userEmail,
        companyName,
        companyEmail,
        apartmentTitle: apartment.title,
        apartmentLocation: apartment.location || apartment.propertyAddress || '',
        rent: apartment.rent,
        currency: (apartment as any).currency || 'JPY',
        listingPurpose: (apartment as any).listingPurpose || 'rent',
        unitNumber: cleanUnit,
      },
    });
  } catch (err) {
    console.error('createApartmentApplication error:', err);
    return res.status(500).json({ success: false, message: 'Failed to create apartment application' });
  }
};

export const getMyApartmentApplications = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id || (req as any).user?.userId || (req as any).user?._id;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const apps = await ApartmentApplication.find({ user: userId, status: { $ne: 'withdrawn' } })
      .populate({
        path: 'apartment',
        populate: { path: 'company', select: 'name email phone avatar profilePicture photo address country' },
      })
      .populate('user', 'name email phone avatar profilePicture photo')
      .populate('reviewedBy', 'name email')
      .sort({ createdAt: -1 })
      .lean();

    const companyUserIds = Array.from(
      new Set(
        apps
          .map((a: any) => String(a?.apartment?.company?._id || a?.apartment?.company || ''))
          .filter(Boolean)
      )
    );
    const companyDocs =
      companyUserIds.length > 0
        ? await Company.find({ user: { $in: companyUserIds } })
            .select('user name email phone address website description logo licenseNumber country')
            .lean()
            .catch(() => [])
        : [];
    const companyByUserId = new Map<string, any>();
    companyDocs.forEach((c: any) => {
      if (c?.user) companyByUserId.set(String(c.user), c);
    });

    const enriched = apps.map((a: any) => {
      const cUserId = String(a?.apartment?.company?._id || a?.apartment?.company || '');
      const cDoc = companyByUserId.get(cUserId) || null;
      return {
        ...a,
        companyProfile: cDoc,
      };
    });

    return res.json({ success: true, data: enriched });
  } catch (err) {
    console.error('getMyApartmentApplications error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch applications' });
  }
};

export const getApartmentApplicationsByApartment = async (req: Request, res: Response) => {
  try {
    const { apartmentId } = req.params;
    const apps = await ApartmentApplication.find({ apartment: apartmentId }).sort({ createdAt: -1 });
    return res.json({ success: true, data: apps });
  } catch (err) {
    console.error('getApartmentApplicationsByApartment error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch applications' });
  }
};

export const getAllApartmentApplications = async (req: Request, res: Response) => {
  try {
    if ((req as any).user?.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const apps = await ApartmentApplication.find({})
      .populate('apartment', 'title location rent layout area images propertyAddress')
      .populate({
        path: 'apartment',
        populate: {
          path: 'company',
          select: 'name email phone'
        }
      })
      .populate('user', 'name email phone')
      .populate('reviewedBy', 'name email')
      .sort({ createdAt: -1 });
    return res.json({ success: true, data: apps });
  } catch (err) {
    console.error('getAllApartmentApplications error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch applications' });
  }
};

// Get apartment applications for a company's properties
export const getCompanyApartmentApplications = async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    if (!user) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    // Only allow company or company_agent role to access this endpoint
    if (user.role !== 'company' && user.role !== 'company_agent') {
      return res.status(403).json({ success: false, message: 'Access denied. Company role required.' });
    }

    const userId = getEffectiveCompanyId(user);
    if (!userId) {
      return res.status(401).json({ success: false, message: 'User ID not found' });
    }

    // First, get all apartments belonging to this company
    const companyApartments = await Apartment.find({ 
      company: userId, 
      deletedAt: null 
    }).select('_id');

    const apartmentIds = companyApartments.map(apt => apt._id);

    if (apartmentIds.length === 0) {
      return res.json({ success: true, data: [] });
    }

    // Find all active applications for these apartments
    const apps = await ApartmentApplication.find({ 
      apartment: { $in: apartmentIds },
      status: { $ne: 'withdrawn' }
    })
      .populate('apartment', 'title location rent currency billingPeriod listingPurpose layout area images propertyAddress contactEmail contactPhone units submittedBy')
      .populate({
        path: 'apartment',
        populate: {
          path: 'company',
          select: 'name email phone'
        }
      })
      .populate('user', 'name email phone avatar profilePicture photo')
      .populate('reviewedBy', 'name email')
      .sort({ createdAt: -1 });
    
    return res.json({ success: true, data: apps });
  } catch (err: any) {
    console.error('❌ getCompanyApartmentApplications error:', err);
    return res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch company apartment applications',
      error: err.message 
    });
  }
};

export const getApartmentApplicationById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const requester = (req as any).user;
    const app = await ApartmentApplication.findById(id)
      .populate('apartment', 'company title location rent layout area images propertyAddress description')
      .populate('reviewedBy', 'name email');
    if (!app) return res.status(404).json({ success: false, message: 'Application not found' });

    const requesterId = String(requester?.id || requester?.userId || requester?._id || '');
    const effectiveCompanyId = getEffectiveCompanyId(requester);
    const applicantId = String((app.user as any)?._id || app.user || '');
    const apartmentCompanyId = String((app.apartment as any)?.company?._id || (app.apartment as any)?.company || '');
    const canAccess =
      requester?.role === 'admin' ||
      (requester?.role === 'user' && applicantId === requesterId) ||
      ((requester?.role === 'company' || requester?.role === 'company_agent') && apartmentCompanyId === effectiveCompanyId);

    if (!canAccess) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    return res.json({ success: true, data: app });
  } catch (err) {
    console.error('getApartmentApplicationById error:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch application' });
  }
};

export const updateApartmentApplicationStatus = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const requester = (req as any).user;
    if (requester?.role !== 'admin' && requester?.role !== 'company' && requester?.role !== 'company_agent') {
      return res.status(403).json({ success: false, message: 'Company or admin access required' });
    }

    const existingApplication = await ApartmentApplication.findById(id).populate('apartment', 'company submittedBy');
    if (!existingApplication) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    if (requester.role === 'company' || requester.role === 'company_agent') {
      const requesterId = getEffectiveCompanyId(requester);
      const apartmentCompanyId = String(
        (existingApplication.apartment as any)?.company?._id ||
        (existingApplication.apartment as any)?.company ||
        ''
      );
      if (apartmentCompanyId !== requesterId) {
        return res.status(403).json({ success: false, message: 'Access denied' });
      }
      const permCheck = await checkSubAgentResourceAccess({
        user: requester,
        resourceType: 'application',
        resourceId: String(existingApplication._id),
        ownerUserIds: [(existingApplication as any).submittedBy?.userId, (existingApplication.apartment as any)?.submittedBy?.userId],
        requiredAction: 'approve',
      });
      if (!permCheck.allowed) {
        return res.status(403).json({ success: false, code: 'PERMISSION_REQUIRED', message: permCheck.message });
      }
    }

    const { status, reviewNotes } = req.body;
    const reviewerId = requester.id || requester.userId || requester._id;

    const app = await ApartmentApplication.findByIdAndUpdate(
      id,
      {
        status,
        reviewNotes,
        reviewedAt: new Date(),
        reviewedBy: reviewerId,
      },
      { new: true }
    );

    if (!app) return res.status(404).json({ success: false, message: 'Application not found' });

    await logActivity({
      actorId: reviewerId,
      actorRole: requester.role || 'company',
      actorName: requester.name || requester.email || 'Company',
      targetUserId: app.user,
      targetCompanyId: (existingApplication.apartment as any)?.company?._id || (existingApplication.apartment as any)?.company,
      category: 'application',
      action: 'status_changed',
      title: `Application ${String(status || '').toUpperCase()}`,
      description: `Application ${app.applicationId || app._id} status changed to "${status}"${reviewNotes ? ` — ${reviewNotes}` : ''}.`,
      referenceId: app.applicationId || String(app._id),
    });

    // If approved for a specific room/unit, auto-mark that room as sold (and building as sold if all units are sold)
    if (status === 'approved' && app.unitNumber && app.apartment) {
      try {
        const aptDoc: any = await Apartment.findById(app.apartment);
        if (aptDoc && Array.isArray(aptDoc.units) && aptDoc.units.length > 0) {
          let changed = false;
          aptDoc.units = aptDoc.units.map((u: any) => {
            if (String(u.unitNumber).trim() === String(app.unitNumber).trim()) {
              changed = true;
              return { ...(u.toObject ? u.toObject() : u), status: 'sold' };
            }
            return u;
          });
          if (changed) {
            const allSold = aptDoc.units.every((u: any) => u.status === 'sold' || u.status === 'rented');
            if (allSold) {
              aptDoc.status = 'sold';
            }
            await aptDoc.save();
          }
        }
      } catch (unitErr) {
        console.warn('Auto-mark unit sold failed (non-fatal):', unitErr);
      }
    }

    return res.json({ success: true, data: app });
  } catch (err) {
    console.error('updateApartmentApplicationStatus error:', err);
    return res.status(500).json({ success: false, message: 'Failed to update application status' });
  }
};

export const updateApartmentApplicationTracking = async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    if (!user) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    // Allow admin or the owning company / sub-agent to update tracking
    if (user.role !== 'admin' && user.role !== 'company' && user.role !== 'company_agent') {
      return res.status(403).json({ success: false, message: 'Company or Admin access required' });
    }

    const { id } = req.params;
    const existingApp = await ApartmentApplication.findById(id).populate('apartment', 'company submittedBy');
    if (!existingApp) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    if (user.role === 'company' || user.role === 'company_agent') {
      const aptCompanyId = String(
        (existingApp.apartment as any)?.company?._id ||
        (existingApp.apartment as any)?.company ||
        ''
      );
      const userId = getEffectiveCompanyId(user);
      const userCompanyId = String(user.companyId || user.company || '');
      let ownsApartment = Boolean(aptCompanyId && (aptCompanyId === userId || aptCompanyId === userCompanyId));
      if (!ownsApartment && userId) {
        const companyDoc = await Company.findOne({ $or: [{ _id: aptCompanyId }, { owner: userId }, { user: userId }] }).select('_id owner user').lean().catch(() => null);
        if (companyDoc && (String((companyDoc as any)._id) === aptCompanyId && (String((companyDoc as any).owner) === userId || String((companyDoc as any).user) === userId))) {
          ownsApartment = true;
        }
      }
      if (!ownsApartment) {
        return res.status(403).json({ success: false, message: 'You can only update tracking for your own properties.' });
      }
      const permCheck = await checkSubAgentResourceAccess({
        user,
        resourceType: 'application',
        resourceId: String(existingApp._id),
        ownerUserIds: [(existingApp as any).submittedBy?.userId, (existingApp.apartment as any)?.submittedBy?.userId],
        requiredAction: 'edit',
      });
      if (!permCheck.allowed) {
        return res.status(403).json({ success: false, code: 'PERMISSION_REQUIRED', message: permCheck.message });
      }
    }

    const { trackingStage, movingDate, contractStartDate, managementCompanyStatus, guaranteeCompanyStatus, reviewNotes } = req.body;
    const updaterId = user.id || user.userId || user._id;

    const VALID_STAGES = [
      'application_taken',
      'management_company_examination',
      'management_company_pass',
      'guarantee_company_examination',
      'guarantee_company_pass',
      'moving_date_set',
      'contract_started',
      'completed',
    ];

    const updateData: any = {
      reviewedBy: updaterId,
      reviewedAt: new Date(),
    };

    if (trackingStage) {
      if (!VALID_STAGES.includes(trackingStage)) {
        return res.status(400).json({ success: false, message: 'Invalid tracking stage' });
      }
      updateData.trackingStage = trackingStage;

      // Auto-update related fields based on tracking stage
      if (trackingStage === 'management_company_examination') {
        updateData.managementCompanyStatus = 'under_examination';
        updateData.managementCompanyExaminedAt = new Date();
      } else if (trackingStage === 'management_company_pass') {
        updateData.managementCompanyStatus = 'passed';
        updateData.managementCompanyPassedAt = new Date();
      } else if (trackingStage === 'guarantee_company_examination') {
        updateData.guaranteeCompanyStatus = 'under_examination';
        updateData.guaranteeCompanyExaminedAt = new Date();
      } else if (trackingStage === 'guarantee_company_pass') {
        updateData.guaranteeCompanyStatus = 'passed';
        updateData.guaranteeCompanyPassedAt = new Date();
      }
    }

    if (movingDate !== undefined) {
      updateData.movingDate = movingDate ? new Date(movingDate) : null;
    }

    if (contractStartDate !== undefined) {
      updateData.contractStartDate = contractStartDate ? new Date(contractStartDate) : null;
    }

    if (reviewNotes !== undefined) {
      updateData.reviewNotes = String(reviewNotes);
    }

    if (managementCompanyStatus) {
      updateData.managementCompanyStatus = managementCompanyStatus;
      if (managementCompanyStatus === 'under_examination') {
        updateData.managementCompanyExaminedAt = new Date();
      } else if (managementCompanyStatus === 'passed') {
        updateData.managementCompanyPassedAt = new Date();
      }
    }

    if (guaranteeCompanyStatus) {
      updateData.guaranteeCompanyStatus = guaranteeCompanyStatus;
      if (guaranteeCompanyStatus === 'under_examination') {
        updateData.guaranteeCompanyExaminedAt = new Date();
      } else if (guaranteeCompanyStatus === 'passed') {
        updateData.guaranteeCompanyPassedAt = new Date();
      }
    }

    const app = await ApartmentApplication.findByIdAndUpdate(
      id,
      { $set: updateData },
      { new: true }
    )
      .populate({
        path: 'apartment',
        select: 'title location rent layout area images propertyAddress description currency listingPurpose contactEmail contactPhone agentName propertyOwnerCompany company',
        populate: { path: 'company', select: 'name email phone address' },
      })
      .populate('user', 'name email phone avatar profilePicture photo')
      .populate('reviewedBy', 'name email');

    if (!app) return res.status(404).json({ success: false, message: 'Application not found' });

    await logActivity({
      actorId: updaterId,
      actorRole: user.role || 'company',
      actorName: user.name || user.email || 'Company',
      targetUserId: (app.user as any)?._id || app.user,
      targetCompanyId: (existingApp.apartment as any)?.company?._id || (existingApp.apartment as any)?.company,
      category: 'application',
      action: 'tracking_updated',
      title: 'Application Tracking Stage Updated',
      description: `Updated tracking for ${(app.apartment as any)?.title || 'Property'} (${app.trackingId || app._id}) to "${String(trackingStage || app.trackingStage || '').replace(/_/g, ' ')}".`,
      referenceId: app.trackingId || String(app._id),
      propertyTitle: (app.apartment as any)?.title || '',
    });

    return res.json({ success: true, data: app, message: 'Tracking stage updated successfully' });
  } catch (err) {
    console.error('updateApartmentApplicationTracking error:', err);
    return res.status(500).json({ success: false, message: 'Failed to update application tracking' });
  }
};

export const cancelMyApartmentApplication = async (req: Request, res: Response) => {
  try {
    const reqUser = (req as any).user;
    const userId = String(reqUser?.id || reqUser?.userId || reqUser?._id || '');
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const { id } = req.params;
    const application = await ApartmentApplication.findById(id)
      .populate('apartment')
      .populate('user', 'name email');

    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    const ownerId = String((application.user as any)?._id || application.user || '');
    if (ownerId !== userId && reqUser?.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'You can only cancel your own application.' });
    }

    const apt: any = application.apartment || {};
    const { companyName, companyEmail } = await resolveCompanyContact(apt);
    const pInfo: any = application.personalInfo || {};
    const userName =
      `${pInfo.firstName || ''} ${pInfo.lastName || ''}`.trim() ||
      (application.user as any)?.name ||
      'Applicant';
    const userEmail = pInfo.email || (application.user as any)?.email || '';

    await ApartmentApplication.findByIdAndDelete(id);

    await logActivity({
      actorId: userId,
      actorRole: 'user',
      actorName: userName,
      targetUserId: userId,
      targetCompanyId: apt?.company?._id || apt?.company,
      category: 'application',
      action: 'cancelled',
      title: 'Application Cancelled',
      description: `${userName} cancelled application (${application.applicationId || application._id}) for ${apt.title || 'Property'}${application.unitNumber ? ` (Room ${application.unitNumber})` : ''}.`,
      referenceId: application.applicationId || String(application._id),
      propertyTitle: apt.title || '',
    });

    return res.json({
      success: true,
      message: 'Application cancelled successfully',
      notifications: {
        userName,
        userEmail,
        companyName,
        companyEmail,
        apartmentTitle: apt.title || 'Property',
        apartmentLocation: apt.location || apt.propertyAddress || '',
        unitNumber: application.unitNumber || '',
      },
    });
  } catch (err) {
    console.error('cancelMyApartmentApplication error:', err);
    return res.status(500).json({ success: false, message: 'Failed to cancel application' });
  }
};

export const updateApartmentApplication = async (req: Request, res: Response) => {
  try {
    const reqUser = (req as any).user;
    const reqUserId = String(reqUser?.id || reqUser?.userId || reqUser?._id || '');
    if (!reqUserId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const { id } = req.params;
    const existing = await ApartmentApplication.findById(id).populate('apartment');
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    const apt: any = existing.apartment || {};
    const aptCompanyId = String(apt?.company?._id || apt?.company || '');
    const appUserId = String((existing.user as any)?._id || existing.user || '');

    const canEdit =
      reqUser?.role === 'admin' ||
      ((reqUser?.role === 'company' || reqUser?.role === 'company_agent') && aptCompanyId === getEffectiveCompanyId(reqUser)) ||
      (reqUser?.role === 'user' && appUserId === reqUserId);

    if (!canEdit) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    if (reqUser?.role === 'company_agent') {
      const permCheck = await checkSubAgentResourceAccess({
        user: reqUser,
        resourceType: 'application',
        resourceId: String(existing._id),
        ownerUserIds: [(existing as any).submittedBy?.userId, apt?.submittedBy?.userId],
        requiredAction: 'edit',
      });
      if (!permCheck.allowed) {
        return res.status(403).json({ success: false, code: 'PERMISSION_REQUIRED', message: permCheck.message });
      }
    }

    const {
      unitNumber,
      unit,
      roomNumber,
      country,
      visaCategory,
      statusDetails,
      personalInfo,
      employmentInfo,
      emergencyContactJapan,
      emergencyContactHomeCountry,
      documents,
    } = req.body;

    const updatePayload: any = {};
    if (country !== undefined) updatePayload.country = String(country || '').trim();
    if (visaCategory !== undefined) updatePayload.visaCategory = String(visaCategory || '').trim();
    if (personalInfo !== undefined) updatePayload.personalInfo = personalInfo;
    if (employmentInfo !== undefined) updatePayload.employmentInfo = employmentInfo;
    if (statusDetails !== undefined) updatePayload.statusDetails = statusDetails;
    if (emergencyContactJapan !== undefined) updatePayload.emergencyContactJapan = emergencyContactJapan;
    if (emergencyContactHomeCountry !== undefined) updatePayload.emergencyContactHomeCountry = emergencyContactHomeCountry;
    if (documents !== undefined) updatePayload.documents = documents;

    const rawUnit = unitNumber ?? unit ?? roomNumber;
    if (rawUnit !== undefined) {
      const cleanUnit = String(rawUnit || '').trim();
      updatePayload.unitNumber = cleanUnit;
      const apartmentUnits: any[] = Array.isArray(apt?.units) ? apt.units : [];
      const matchedUnit = apartmentUnits.find((u: any) => String(u.unitNumber).trim() === cleanUnit);
      if (matchedUnit) {
        updatePayload.unitRent = matchedUnit.rent ?? matchedUnit.price ?? apt.rent;
        updatePayload.unitLayout = matchedUnit.layout || apt.layout;
        updatePayload.unitFloor = matchedUnit.floor !== undefined ? String(matchedUnit.floor) : undefined;
        updatePayload.unitSize = matchedUnit.size ?? matchedUnit.area;
      }
    }

    const updateActorAttr = await buildActorAttribution(reqUser);
    if (updateActorAttr) {
      updatePayload.lastUpdatedBy = updateActorAttr;
    }

    const updated = await ApartmentApplication.findByIdAndUpdate(
      id,
      { $set: updatePayload },
      { new: true, runValidators: true }
    )
      .populate('apartment', 'title location rent currency billingPeriod listingPurpose layout area images propertyAddress contactEmail contactPhone units submittedBy')
      .populate('user', 'name email phone avatar profilePicture photo');

    await logActivity({
      actorId: reqUserId,
      actorRole: reqUser?.role || 'company',
      actorName: reqUser?.name || 'Company',
      targetUserId: appUserId,
      targetCompanyId: aptCompanyId || undefined,
      category: 'application',
      action: 'updated',
      title: 'Application Details Updated',
      description: `Updated application (${existing.applicationId || existing._id}) for ${apt.title || 'Property'}.`,
      referenceId: existing.applicationId || String(existing._id),
      propertyTitle: apt.title || '',
    });

    return res.json({ success: true, message: 'Application updated successfully', data: updated });
  } catch (err) {
    console.error('updateApartmentApplication error:', err);
    return res.status(500).json({ success: false, message: 'Failed to update application' });
  }
};

export const deleteApartmentApplication = async (req: Request, res: Response) => {
  try {
    const reqUser = (req as any).user;
    const reqUserId = String(reqUser?.id || reqUser?.userId || reqUser?._id || '');
    if (!reqUserId || (reqUser?.role !== 'admin' && reqUser?.role !== 'company' && reqUser?.role !== 'company_agent')) {
      return res.status(403).json({ success: false, message: 'Company or admin access required' });
    }

    const { id } = req.params;
    const existing = await ApartmentApplication.findById(id).populate('apartment', 'company title submittedBy');
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    const apt: any = existing.apartment || {};
    const aptCompanyId = String(apt?.company?._id || apt?.company || '');
    if ((reqUser.role === 'company' || reqUser.role === 'company_agent') && aptCompanyId !== getEffectiveCompanyId(reqUser)) {
      return res.status(403).json({ success: false, message: 'You can only delete applications for your own properties.' });
    }
    if (reqUser.role === 'company_agent') {
      const permCheck = await checkSubAgentResourceAccess({
        user: reqUser,
        resourceType: 'application',
        resourceId: String(existing._id),
        ownerUserIds: [(existing as any).submittedBy?.userId, apt?.submittedBy?.userId],
        requiredAction: 'delete',
      });
      if (!permCheck.allowed) {
        return res.status(403).json({ success: false, code: 'PERMISSION_REQUIRED', message: permCheck.message });
      }
    }

    await ApartmentApplication.findByIdAndDelete(id);

    await logActivity({
      actorId: reqUserId,
      actorRole: reqUser.role,
      actorName: reqUser.name || 'Company',
      targetUserId: String((existing.user as any)?._id || existing.user || ''),
      targetCompanyId: aptCompanyId || undefined,
      category: 'application',
      action: 'deleted',
      title: 'Application Deleted',
      description: `Deleted application (${existing.applicationId || existing._id}) for ${apt.title || 'Property'}.`,
      referenceId: existing.applicationId || String(existing._id),
      propertyTitle: apt.title || '',
    });

    return res.json({ success: true, message: 'Application deleted successfully' });
  } catch (err) {
    console.error('deleteApartmentApplication error:', err);
    return res.status(500).json({ success: false, message: 'Failed to delete application' });
  }
};
