import { RequestHandler } from 'express';
import VisitRequest from '../models/visit-request.model';
import { logActivity } from '../utils/activityLogger';
import Apartment from '../models/apartment.model';
import User from '../models/user.model';
import { getSocketIO } from '../utils/socket';
import { getEffectiveCompanyId, buildActorAttribution } from '../middleware/auth';
import { checkSubAgentResourceAccess } from '../utils/subAgentPermission';

/**
 * USER: create a visit request for a selected apartment
 * Notifies company & admin in real time
 */
export const createVisitRequest: RequestHandler = async (req, res) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthorized' });

    const { apartmentId, apartmentTitle, apartmentLocation, unitNumber, country, preferredDate, preferredTime, additionalNotes, targetUserId, userName, userEmail, userPhone } = req.body;
    const cleanUnit = unitNumber ? String(unitNumber).trim() : '';
    const isCompanyOrAdmin = req.user.role === 'company' || req.user.role === 'company_agent' || req.user.role === 'admin';
    const userId = isCompanyOrAdmin && targetUserId ? String(targetUserId) : req.user.id;

    // Validate required fields
    if (!apartmentId || !preferredDate || !preferredTime) {
      return res.status(400).json({ 
        message: 'Missing required fields',
        required: ['apartmentId', 'preferredDate', 'preferredTime']
      });
    }

    if (isCompanyOrAdmin && !targetUserId) {
      return res.status(400).json({ message: 'Please select a user for this visit request.' });
    }

    // Get user details
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Apartment validation
    const apartment = await Apartment.findById(apartmentId).populate('company', 'id email name role');
    if (!apartment || apartment.deletedAt) {
      return res.status(404).json({ message: 'Apartment not found' });
    }

    if (req.user.role === 'company' || req.user.role === 'company_agent') {
      const aptCompanyId = String((apartment.company as any)?._id || apartment.company || '');
      if (aptCompanyId !== getEffectiveCompanyId(req.user)) {
        return res.status(403).json({ message: 'You can only create visit requests for your own listed properties.' });
      }
    }

    // Prevent duplicate active visit request by the same user for the same property/room until cancelled
    const dupVisitFilter: any = {
      userId: user._id,
      apartmentId: apartment._id,
      deletedAt: null,
      status: { $ne: 'cancelled' },
    };
    if (cleanUnit) {
      dupVisitFilter.unitNumber = cleanUnit;
    }
    const existingActiveVisit = await VisitRequest.findOne(dupVisitFilter).lean();
    if (existingActiveVisit) {
      return res.status(400).json({
        message: isCompanyOrAdmin
          ? (cleanUnit
              ? `This user already has an active visit request for Room ${cleanUnit} of this property.`
              : 'This user already has an active visit request for this property.')
          : (cleanUnit
              ? `You have already requested a visit for Room ${cleanUnit} of this property. You can request again only after it is cancelled.`
              : 'You have already requested a visit for this property. You can request again only after it is cancelled.'),
      });
    }

    // Create visit request
    const actorAttr = await buildActorAttribution(req.user);
    const visitRequest = await VisitRequest.create({
      apartmentId: apartment._id,
      apartmentTitle: apartmentTitle || apartment.title || 'Property',
      apartmentLocation: apartmentLocation || apartment.location || (apartment as any).propertyAddress || 'Location not specified',
      ...(cleanUnit ? { unitNumber: cleanUnit } : {}),
      userId: user._id,
      userName: userName || user.name,
      userEmail: userEmail || user.email,
      userPhone: userPhone || user.phone || 'N/A',
      country: country || '',
      preferredDate,
      preferredTime,
      additionalNotes,
      status: 'pending',
      companyId: apartment.company,
      companyName: (apartment.company as any)?.name || 'Unknown Company',
      ...(actorAttr ? { submittedBy: actorAttr, lastUpdatedBy: actorAttr } : {}),
    });

    // Real-time notifications
    const io = getSocketIO();
    io.emit('notification', {
      type: 'visit_request_created',
      to: ['admin', 'company'],
      companyId: apartment.company,
      userId,
      visitRequestId: visitRequest._id,
      message: `New visit request created for apartment ${apartment.title}`,
    });

    await logActivity({
      actorId: req.user.id,
      actorRole: req.user.role || 'user',
      actorName: visitRequest.userName || 'User',
      targetUserId: visitRequest.userId,
      targetCompanyId: visitRequest.companyId,
      category: 'visit',
      action: 'created',
      title: 'Visit Request Submitted',
      description: `Requested a property visit for ${apartment.title} on ${visitRequest.preferredDate ? String(visitRequest.preferredDate).slice(0, 10) : ''} at ${visitRequest.preferredTime}.`,
      referenceId: `VST-${String(visitRequest._id).slice(-8).toUpperCase()}`,
      propertyTitle: apartment.title || '',
    });

    res.status(201).json({ success: true, data: visitRequest, message: 'Visit request created successfully' });
  } catch (err: any) {
    console.error('❌ createVisitRequest error:', err.message || err);
    console.error('❌ Error details:', err);
    
    // Handle specific MongoDB validation errors
    if (err.name === 'ValidationError') {
      const validationErrors = Object.values(err.errors).map((error: any) => error.message);
      return res.status(400).json({ 
        message: 'Validation error', 
        errors: validationErrors 
      });
    }
    
    // Handle duplicate key errors
    if (err.code === 11000) {
      return res.status(400).json({ 
        message: 'Duplicate visit request found' 
      });
    }
    
    res.status(500).json({ 
      message: 'Failed to create visit request',
      error: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
    });
  }
};

/**
 * USER: get his own visit requests
 */
export const getMyVisitRequests: RequestHandler = async (req, res) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthorized' });

    // Filter out soft-deleted visit requests
    const visitRequests = await VisitRequest.find({ 
      userId: req.user.id,
      deletedAt: null
    }).sort({ createdAt: -1 }).lean();

    const aptIds = Array.from(new Set(visitRequests.map((v: any) => String(v.apartmentId || '')).filter(Boolean)));
    const companyIds = Array.from(new Set(visitRequests.map((v: any) => String(v.companyId || '')).filter(Boolean)));
    const [apartments, companyUsers] = await Promise.all([
      aptIds.length > 0
        ? Apartment.find({ _id: { $in: aptIds } })
            .select('title location propertyAddress images rent currency listingPurpose layout area propertyType contactEmail contactPhone description submittedBy')
            .lean()
        : Promise.resolve([]),
      companyIds.length > 0
        ? User.find({ _id: { $in: companyIds } }).select('name email').lean()
        : Promise.resolve([]),
    ]);
    const aptMap = new Map<string, any>();
    apartments.forEach((a: any) => aptMap.set(String(a._id), a));
    const companyEmailMap = new Map<string, string>();
    companyUsers.forEach((u: any) => { if (u.email) companyEmailMap.set(String(u._id), u.email); });

    const enriched = visitRequests.map((v: any) => {
      const apt = aptMap.get(String(v.apartmentId || '')) || null;
      return {
        ...v,
        apartment: apt,
        companyEmail: apt?.contactEmail || companyEmailMap.get(String(v.companyId || '')) || '',
      };
    });

    res.json({ success: true, data: enriched });
  } catch (err: any) {
    console.error('getMyVisitRequests error:', err.message || err);
    res.status(500).json({ message: 'Failed to fetch visit requests' });
  }
};

/**
 * COMPANY: get visit requests for apartments owned by the company
 */
export const getCompanyVisitRequests: RequestHandler = async (req, res) => {
  try {
    if (!req.user || (req.user.role !== 'company' && req.user.role !== 'company_agent')) {
      return res.status(403).json({ message: 'Company access only' });
    }

    const companyOwnerId = getEffectiveCompanyId(req.user);
    const visitRequests = await VisitRequest.find({ 
      companyId: companyOwnerId,
      deletedAt: null,
    }).sort({ createdAt: -1 }).lean();

    const userIds = Array.from(new Set(visitRequests.map((v: any) => String(v.userId || '')).filter(Boolean)));
    const aptIds = Array.from(new Set(visitRequests.map((v: any) => String(v.apartmentId || '')).filter(Boolean)));
    const [users, apartments] = await Promise.all([
      userIds.length > 0 ? User.find({ _id: { $in: userIds } }).select('avatar profilePicture photo').lean() : Promise.resolve([]),
      aptIds.length > 0
        ? Apartment.find({ _id: { $in: aptIds } })
            .select('title location propertyAddress images rent currency listingPurpose layout area propertyType contactEmail contactPhone description submittedBy')
            .lean()
        : Promise.resolve([]),
    ]);
    const avatarByUserId = new Map<string, string>();
    users.forEach((u: any) => {
      const pic = u.avatar || u.profilePicture || u.photo || '';
      if (pic) avatarByUserId.set(String(u._id), pic);
    });
    const aptMap = new Map<string, any>();
    apartments.forEach((a: any) => aptMap.set(String(a._id), a));

    const enriched = visitRequests.map((v: any) => {
      const apt = aptMap.get(String(v.apartmentId || '')) || null;
      return {
        ...v,
        userAvatar: avatarByUserId.get(String(v.userId || '')) || v.userAvatar || '',
        apartment: apt,
        companyEmail: apt?.contactEmail || (req.user as any)?.email || '',
      };
    });

    res.json({ success: true, data: enriched });
  } catch (err: any) {
    console.error('getCompanyVisitRequests error:', err.message || err);
    res.status(500).json({ message: 'Failed to fetch visit requests' });
  }
};

/**
 * ADMIN: get all visit requests
 */
export const getAllVisitRequests: RequestHandler = async (req, res) => {
  try {
    
    if (!req.user || req.user.role !== 'admin') {
      console.warn('⚠️ Unauthorized access attempt to getAllVisitRequests');
      return res.status(403).json({ success: false, message: 'Admin access only' });
    }

    // Filter out soft-deleted visit requests
    const visitRequests = await VisitRequest.find({ deletedAt: null })
      .sort({ createdAt: -1 })
      .lean();
    
    res.json({ success: true, data: visitRequests });
  } catch (err: any) {
    console.error('❌ getAllVisitRequests error:', err.message || err);
    console.error('❌ Error stack:', err.stack);
    res.status(500).json({ success: false, message: 'Failed to fetch visit requests', error: err.message });
  }
};

/**
 * COMPANY/ADMIN: confirm a visit request
 * Notifies the user in real time
 */
export const confirmVisitRequest: RequestHandler = async (req, res) => {
  try {
    if (!req.user || (req.user.role !== 'company' && req.user.role !== 'company_agent' && req.user.role !== 'admin')) {
      return res.status(403).json({ message: 'Company or Admin access only' });
    }

    const { id } = req.params;
    const visitRequest = await VisitRequest.findById(id);
    if (!visitRequest || visitRequest.deletedAt) {
      return res.status(404).json({ message: 'Visit request not found' });
    }

    // If company, enforce ownership
    if (req.user.role === 'company' || req.user.role === 'company_agent') {
      if (visitRequest.companyId?.toString() !== getEffectiveCompanyId(req.user)) {
        return res.status(403).json({ message: 'Not authorized to confirm this visit request' });
      }
      if (req.user.role === 'company_agent') {
        const apt: any = await Apartment.findById(visitRequest.apartmentId).select('submittedBy').lean();
        const permCheck = await checkSubAgentResourceAccess({
          user: req.user,
          resourceType: 'visit_request',
          resourceId: String(visitRequest._id),
          ownerUserIds: [(visitRequest as any).submittedBy?.userId, apt?.submittedBy?.userId],
          requiredAction: 'approve',
        });
        if (!permCheck.allowed) {
          return res.status(403).json({ success: false, code: 'PERMISSION_REQUIRED', message: permCheck.message });
        }
      }
    }

    visitRequest.status = 'confirmed';
    await visitRequest.save();

    // Notify user & admin
    const io = getSocketIO();
    io.emit('notification', {
      type: 'visit_request_confirmed',
      to: ['user', 'admin'],
      userId: visitRequest.userId,
      visitRequestId: visitRequest._id,
      message: 'Your visit request has been confirmed',
    });

    res.json({ success: true, data: visitRequest, message: 'Visit request confirmed' });
  } catch (err: any) {
    console.error('confirmVisitRequest error:', err.message || err);
    res.status(500).json({ message: 'Failed to confirm visit request' });
  }
};

/**
 * COMPANY/ADMIN: cancel a visit request
 */
export const cancelVisitRequest: RequestHandler = async (req, res) => {
  try {
    if (!req.user || (req.user.role !== 'company' && req.user.role !== 'company_agent' && req.user.role !== 'admin')) {
      return res.status(403).json({ message: 'Company or Admin access only' });
    }

    const { id } = req.params;
    const visitRequest = await VisitRequest.findById(id);
    if (!visitRequest || visitRequest.deletedAt) {
      return res.status(404).json({ message: 'Visit request not found' });
    }

    // If company, enforce ownership
    if (req.user.role === 'company' || req.user.role === 'company_agent') {
      if (visitRequest.companyId?.toString() !== getEffectiveCompanyId(req.user)) {
        return res.status(403).json({ message: 'Not authorized to cancel this visit request' });
      }
      if (req.user.role === 'company_agent') {
        const apt: any = await Apartment.findById(visitRequest.apartmentId).select('submittedBy').lean();
        const permCheck = await checkSubAgentResourceAccess({
          user: req.user,
          resourceType: 'visit_request',
          resourceId: String(visitRequest._id),
          ownerUserIds: [(visitRequest as any).submittedBy?.userId, apt?.submittedBy?.userId],
          requiredAction: 'approve',
        });
        if (!permCheck.allowed) {
          return res.status(403).json({ success: false, code: 'PERMISSION_REQUIRED', message: permCheck.message });
        }
      }
    }

    visitRequest.status = 'cancelled';
    await visitRequest.save();

    // Notify user & admin
    const io = getSocketIO();
    io.emit('notification', {
      type: 'visit_request_cancelled',
      to: ['user', 'admin'],
      userId: visitRequest.userId,
      visitRequestId: visitRequest._id,
      message: 'Your visit request has been cancelled',
    });

    res.json({ success: true, data: visitRequest, message: 'Visit request cancelled' });
  } catch (err: any) {
    console.error('cancelVisitRequest error:', err.message || err);
    res.status(500).json({ message: 'Failed to cancel visit request' });
  }
};

/**
 * COMPANY/ADMIN: mark visit request as completed
 */
export const completeVisitRequest: RequestHandler = async (req, res) => {
  try {
    if (!req.user || (req.user.role !== 'company' && req.user.role !== 'company_agent' && req.user.role !== 'admin')) {
      return res.status(403).json({ message: 'Company or Admin access only' });
    }

    const { id } = req.params;
    const visitRequest = await VisitRequest.findById(id);
    if (!visitRequest || visitRequest.deletedAt) {
      return res.status(404).json({ message: 'Visit request not found' });
    }

    // If company, enforce ownership
    if (req.user.role === 'company' || req.user.role === 'company_agent') {
      if (visitRequest.companyId?.toString() !== getEffectiveCompanyId(req.user)) {
        return res.status(403).json({ message: 'Not authorized to complete this visit request' });
      }
      if (req.user.role === 'company_agent') {
        const apt: any = await Apartment.findById(visitRequest.apartmentId).select('submittedBy').lean();
        const permCheck = await checkSubAgentResourceAccess({
          user: req.user,
          resourceType: 'visit_request',
          resourceId: String(visitRequest._id),
          ownerUserIds: [(visitRequest as any).submittedBy?.userId, apt?.submittedBy?.userId],
          requiredAction: 'approve',
        });
        if (!permCheck.allowed) {
          return res.status(403).json({ success: false, code: 'PERMISSION_REQUIRED', message: permCheck.message });
        }
      }
    }

    visitRequest.status = 'completed';
    await visitRequest.save();

    // Notify user & admin
    const io = getSocketIO();
    io.emit('notification', {
      type: 'visit_request_completed',
      to: ['user', 'admin'],
      userId: visitRequest.userId,
      visitRequestId: visitRequest._id,
      message: 'Your visit request has been marked as completed',
    });

    res.json({ success: true, data: visitRequest, message: 'Visit request completed' });
  } catch (err: any) {
    console.error('completeVisitRequest error:', err.message || err);
    res.status(500).json({ message: 'Failed to complete visit request' });
  }
};

/**
 * Update visit request status (generic method)
 */
export const updateVisitRequestStatus: RequestHandler = async (req, res) => {
  try {
    if (!req.user || (req.user.role !== 'company' && req.user.role !== 'company_agent' && req.user.role !== 'admin')) {
      return res.status(403).json({ message: 'Company or Admin access only' });
    }

    const { id } = req.params;
    const { status } = req.body;

    if (!['pending', 'confirmed', 'cancelled', 'completed'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }

    const visitRequest = await VisitRequest.findById(id);
    if (!visitRequest || visitRequest.deletedAt) {
      return res.status(404).json({ message: 'Visit request not found' });
    }

    // If company or company_agent, enforce ownership
    if (req.user.role === 'company' || req.user.role === 'company_agent') {
      if (visitRequest.companyId?.toString() !== getEffectiveCompanyId(req.user)) {
        return res.status(403).json({ message: 'Not authorized to update this visit request' });
      }
      if (req.user.role === 'company_agent') {
        const apt: any = await Apartment.findById(visitRequest.apartmentId).select('submittedBy').lean();
        const permCheck = await checkSubAgentResourceAccess({
          user: req.user,
          resourceType: 'visit_request',
          resourceId: String(visitRequest._id),
          ownerUserIds: [(visitRequest as any).submittedBy?.userId, apt?.submittedBy?.userId],
          requiredAction: 'approve',
        });
        if (!permCheck.allowed) {
          return res.status(403).json({ success: false, code: 'PERMISSION_REQUIRED', message: permCheck.message });
        }
      }
    }

    visitRequest.status = status;
    await visitRequest.save();

    // Notify user & admin
    const io = getSocketIO();
    io.emit('notification', {
      type: 'visit_request_status_updated',
      to: ['user', 'admin'],
      userId: visitRequest.userId,
      visitRequestId: visitRequest._id,
      message: `Your visit request status has been updated to ${status}`,
    });

    await logActivity({
      actorId: req.user.id,
      actorRole: req.user.role,
      actorName: (req.user as any).name || (req.user as any).email || req.user.role,
      targetUserId: visitRequest.userId,
      targetCompanyId: visitRequest.companyId,
      category: 'visit',
      action: status === 'cancelled' ? 'cancelled' : 'status_changed',
      title: `Visit Request ${String(status).toUpperCase()}`,
      description: `Visit request for ${visitRequest.apartmentTitle || 'Property'} marked as "${status}".`,
      referenceId: `VST-${String(visitRequest._id).slice(-8).toUpperCase()}`,
      propertyTitle: visitRequest.apartmentTitle || '',
    });

    res.json({ success: true, data: visitRequest, message: 'Visit request status updated' });
  } catch (err: any) {
    console.error('updateVisitRequestStatus error:', err.message || err);
    res.status(500).json({ message: 'Failed to update visit request status' });
  }
};

export const updateVisitRequest: RequestHandler = async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const visitRequest = await VisitRequest.findById(req.params.id);
    if (!visitRequest || visitRequest.deletedAt) {
      return res.status(404).json({ message: 'Visit request not found' });
    }

    const isOwnerUser = String(visitRequest.userId) === String(req.user.id);
    const isOwnerCompany =
      (req.user.role === 'company' || req.user.role === 'company_agent') &&
      String(visitRequest.companyId) === getEffectiveCompanyId(req.user);
    const isAdmin = req.user.role === 'admin';
    if (!isOwnerUser && !isOwnerCompany && !isAdmin) {
      return res.status(403).json({ message: 'Not authorized to update this visit request' });
    }
    if (req.user.role === 'company_agent') {
      const apt: any = await Apartment.findById(visitRequest.apartmentId).select('submittedBy').lean();
      const permCheck = await checkSubAgentResourceAccess({
        user: req.user,
        resourceType: 'visit_request',
        resourceId: String(visitRequest._id),
        ownerUserIds: [(visitRequest as any).submittedBy?.userId, apt?.submittedBy?.userId],
        requiredAction: 'edit',
      });
      if (!permCheck.allowed) {
        return res.status(403).json({ success: false, code: 'PERMISSION_REQUIRED', message: permCheck.message });
      }
    }

    const updateData: Partial<Pick<
      typeof visitRequest,
      'preferredDate' | 'preferredTime' | 'additionalNotes'
    >> = {};

    if (req.body.preferredDate !== undefined) {
      const preferredDate = new Date(req.body.preferredDate);
      if (!Number.isFinite(preferredDate.getTime())) {
        return res.status(400).json({ message: 'Invalid preferred date' });
      }
      updateData.preferredDate = preferredDate;
    }
    if (req.body.preferredTime !== undefined) {
      if (typeof req.body.preferredTime !== 'string' || !req.body.preferredTime.trim()) {
        return res.status(400).json({ message: 'Invalid preferred time' });
      }
      updateData.preferredTime = req.body.preferredTime.trim();
    }
    if (req.body.additionalNotes !== undefined) {
      if (typeof req.body.additionalNotes !== 'string') {
        return res.status(400).json({ message: 'Invalid additional notes' });
      }
      updateData.additionalNotes = req.body.additionalNotes;
    }

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({ message: 'No editable fields provided' });
    }

    Object.assign(visitRequest, updateData);
    await visitRequest.save();

    await logActivity({
      actorId: req.user.id,
      actorRole: req.user.role,
      actorName: (req.user as any).name || (req.user as any).email || req.user.role,
      targetUserId: visitRequest.userId,
      targetCompanyId: visitRequest.companyId,
      category: 'visit',
      action: 'updated',
      title: 'Visit Schedule Updated',
      description: `Updated visit schedule for ${visitRequest.apartmentTitle || 'Property'} to ${visitRequest.preferredDate ? String(visitRequest.preferredDate).slice(0, 10) : ''} ${visitRequest.preferredTime || ''}.`,
      referenceId: `VST-${String(visitRequest._id).slice(-8).toUpperCase()}`,
      propertyTitle: visitRequest.apartmentTitle || '',
    });

    return res.json({
      success: true,
      data: visitRequest,
      message: 'Visit request updated successfully',
    });
  } catch (err: any) {
    console.error('updateVisitRequest error:', err.message || err);
    return res.status(500).json({ message: 'Failed to update visit request' });
  }
};

/**
 * Get visit request by ID
 */
export const getVisitRequestById: RequestHandler = async (req, res) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthorized' });

    const { id } = req.params;
    const visitRequest = await VisitRequest.findById(id);
    
    if (!visitRequest || visitRequest.deletedAt) {
      return res.status(404).json({ message: 'Visit request not found' });
    }

    // Check access permissions
    if (req.user.role === 'user' && visitRequest.userId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to view this visit request' });
    }

    if ((req.user.role === 'company' || req.user.role === 'company_agent') && visitRequest.companyId?.toString() !== getEffectiveCompanyId(req.user)) {
      return res.status(403).json({ message: 'Not authorized to view this visit request' });
    }

    res.json({ success: true, data: visitRequest });
  } catch (err: any) {
    console.error('getVisitRequestById error:', err.message || err);
    res.status(500).json({ message: 'Failed to fetch visit request' });
  }
};

/**
 * Get visit requests for a specific apartment
 */
export const getApartmentVisitRequests: RequestHandler = async (req, res) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthorized' });

    const { apartmentId } = req.params;
    
    // Verify apartment exists and user has access
    const apartment = await Apartment.findById(apartmentId);
    if (!apartment || apartment.deletedAt) {
      return res.status(404).json({ message: 'Apartment not found' });
    }

    // Check access permissions
    if (req.user.role === 'user') {
      // Users can only see their own visit requests for this apartment
      const visitRequests = await VisitRequest.find({
        apartmentId,
        userId: req.user.id
      }).sort({ createdAt: -1 });
      
      return res.json({ success: true, data: visitRequests });
    }

    if (req.user.role === 'company' || req.user.role === 'company_agent') {
      // Companies and sub-agents can only see visit requests for their own apartments
      if (apartment.company.toString() !== getEffectiveCompanyId(req.user)) {
        return res.status(403).json({ message: 'Not authorized to view visit requests for this apartment' });
      }
      
      const visitRequests = await VisitRequest.find({
        apartmentId
      }).sort({ createdAt: -1 });
      
      return res.json({ success: true, data: visitRequests });
    }

    if (req.user.role === 'admin') {
      // Admins can see all visit requests
      const visitRequests = await VisitRequest.find({
        apartmentId
      }).sort({ createdAt: -1 });
      
      return res.json({ success: true, data: visitRequests });
    }

    res.status(403).json({ message: 'Access denied' });
  } catch (err: any) {
    console.error('getApartmentVisitRequests error:', err.message || err);
    res.status(500).json({ message: 'Failed to fetch apartment visit requests' });
  }
};

/**
 * ADMIN/USER: delete visit request (soft delete)
 * Users can delete their own visit requests, admins can delete any
 */
export const deleteVisitRequest: RequestHandler = async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    const { id } = req.params;
    const visitRequest = await VisitRequest.findById(id);
    
    if (!visitRequest || visitRequest.deletedAt) {
      return res.status(404).json({ message: 'Visit request not found' });
    }

    // Check authorization: admin can delete any, users can delete their own, companies can delete visits for their properties
    if (req.user.role !== 'admin') {
      const isOwnerUser = String(visitRequest.userId) === String(req.user.id);
      const isOwnerCompany = (req.user.role === 'company' || req.user.role === 'company_agent') && String(visitRequest.companyId) === getEffectiveCompanyId(req.user);
      if (!isOwnerUser && !isOwnerCompany) {
        return res.status(403).json({ message: 'Not authorized to delete this visit request' });
      }
      if (req.user.role === 'company_agent') {
        const apt: any = await Apartment.findById(visitRequest.apartmentId).select('submittedBy').lean();
        const permCheck = await checkSubAgentResourceAccess({
          user: req.user,
          resourceType: 'visit_request',
          resourceId: String(visitRequest._id),
          ownerUserIds: [(visitRequest as any).submittedBy?.userId, apt?.submittedBy?.userId],
          requiredAction: 'delete',
        });
        if (!permCheck.allowed) {
          return res.status(403).json({ success: false, code: 'PERMISSION_REQUIRED', message: permCheck.message });
        }
      }
    }

    visitRequest.deletedAt = new Date();
    await visitRequest.save();

    await logActivity({
      actorId: req.user.id,
      actorRole: req.user.role,
      actorName: (req.user as any).name || (req.user as any).email || 'User',
      targetUserId: visitRequest.userId,
      targetCompanyId: visitRequest.companyId,
      category: 'visit',
      action: 'deleted',
      title: 'Visit Request Deleted',
      description: `Deleted visit request for ${visitRequest.apartmentTitle || 'Property'} (${visitRequest.preferredDate} ${visitRequest.preferredTime}).`,
      referenceId: `VST-${String(visitRequest._id).slice(-8).toUpperCase()}`,
      propertyTitle: visitRequest.apartmentTitle || '',
    });

    res.json({ success: true, message: 'Visit request deleted successfully' });
  } catch (err: any) {
    console.error('deleteVisitRequest error:', err.message || err);
    res.status(500).json({ message: 'Failed to delete visit request' });
  }
};
