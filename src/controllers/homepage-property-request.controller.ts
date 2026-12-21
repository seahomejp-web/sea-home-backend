import { Request, Response } from 'express';
import { buildActorAttribution, getEffectiveCompanyId } from '../middleware/auth';
import { checkSubAgentResourceAccess } from '../utils/subAgentPermission';
import mongoose, { Types } from 'mongoose';
import jwt from 'jsonwebtoken';
import HomepagePropertyRequest from '../models/homepage-property-request.model';
import User from '../models/user.model';
import Company from '../models/company.model';
import { logActivity } from '../utils/activityLogger';
import Notification from '../models/notification.model';
import { getSocketIO } from '../utils/socket';
import config from '../config/environment.config';

interface AuthedRequest extends Request {
  user?: any;
}

// Create a new homepage property request
export const createHomepagePropertyRequest = async (req: AuthedRequest, res: Response) => {
  try {
    
    const {
      targetUserId,
      customerId,
      customerUserId,
      customerName,
      customerEmail,
      rentBudget,
      initialCost,
      residents,
      moveInDate,
      layout,
      japaneseLevel,
      visaType,
      country,
      prefecture,
      city,
      stationName,
      schoolLocation,
      schoolName,
      workplaceLocation,
      workplaceName,
      numberOfPersons,
      relation,
      hasJapaneseEmergencyContact,
      customerSnsLink,
      customerSnsGroupLink,
      hasChildrenUnder10,
      additionalNotes,
      countryCode,
      phoneNumber,
      whatsappAvailable
    } = req.body;

    // Validate required fields
    const requiredFields = [
      'customerName',
      'customerEmail',
      'rentBudget',
      'initialCost',
      'moveInDate'
    ];

    const missingFields = requiredFields.filter(field => !req.body[field] || String(req.body[field]).trim() === '');
    if (missingFields.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Missing required fields: ${missingFields.join(', ')}`
      });
    }

    // Resolve authenticated user ID if available (or targetUserId when created by company/admin)
    let resolvedCustomerId = targetUserId || customerId || '';
    let resolvedCustomerUserId = targetUserId || customerUserId || '';
    let resolvedCustomerName = customerName || '';
    let resolvedCustomerEmail = customerEmail || '';

    if (targetUserId) {
      const targetUser: any = await User.findById(targetUserId).select('_id name email').lean().catch(() => null);
      if (targetUser) {
        resolvedCustomerId = String(targetUser._id);
        resolvedCustomerUserId = String(targetUser._id);
        if (!resolvedCustomerName) resolvedCustomerName = targetUser.name || '';
        if (!resolvedCustomerEmail) resolvedCustomerEmail = targetUser.email || '';
      }
    }

    const authHeaderForUser = req.headers.authorization;
    if (authHeaderForUser && authHeaderForUser.startsWith('Bearer ')) {
      try {
        const decoded = jwt.verify(authHeaderForUser.substring(7), config.JWT_SECRET) as any;
        const tokenUid = decoded.id || decoded.userId || decoded._id;
        if (tokenUid && !resolvedCustomerId) {
          resolvedCustomerId = String(tokenUid);
        }
      } catch {
        // ignore invalid token on public endpoint
      }
    }

    // Create the property request
    const requestData: any = {
      customerId: resolvedCustomerId || 'anonymous',
      ...(resolvedCustomerUserId ? { customerUserId: resolvedCustomerUserId } : {}),
      customerName: resolvedCustomerName || 'Anonymous User',
      customerEmail: resolvedCustomerEmail || 'anonymous@seahome.net',
      requestDate: new Date(),
      rentBudget: String(rentBudget).trim(),
      initialCost: String(initialCost).trim(),
      residents: residents || '',
      moveInDate: String(moveInDate).trim(),
      layout: layout || '',
      japaneseLevel: japaneseLevel || '',
      visaType: visaType || '',
      country: country || '',
      prefecture: prefecture || '',
      city: city || '',
      stationName: stationName || '',
      schoolLocation: schoolLocation || '',
      schoolName: schoolName || '',
      workplaceLocation: workplaceLocation || '',
      workplaceName: workplaceName || '',
      numberOfPersons: numberOfPersons ? String(numberOfPersons).trim() : '',
      relation: relation || '',
      hasJapaneseEmergencyContact: hasJapaneseEmergencyContact || '',
      customerSnsLink: customerSnsLink || '',
      customerSnsGroupLink: customerSnsGroupLink || '',
      hasChildrenUnder10: hasChildrenUnder10 || '',
      additionalNotes: additionalNotes || '',
      countryCode: countryCode || '',
      phoneNumber: phoneNumber || '',
      whatsappAvailable: Boolean(whatsappAvailable),
      ignoredBy: [],
      source: 'homepage'
    };
    
    // Include customerUserId if provided (for agent-submitted requests)
    if (customerUserId && customerUserId.trim() !== '') {
      requestData.customerUserId = customerUserId.trim();
      
      // Try to get agent info from authenticated user first
      let agentId: string | null = null;
      let agentEmail: string | null = null;
      
      // Check if request has authenticated user (from middleware)
      const user = (req as AuthedRequest).user;
      if (user && user.role === 'agent') {
        agentId = user.userId || user.id || user._id?.toString();
        agentEmail = user.email;
      } else {
        // Try to extract from auth token if present
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
          try {
            const token = authHeader.substring(7);
            const decoded = jwt.verify(token, config.JWT_SECRET) as any;
            if (decoded && decoded.role === 'agent') {
              const agent = await User.findById(decoded.id);
              if (agent && agent.role === 'agent') {
                agentId = (agent._id as mongoose.Types.ObjectId).toString();
                agentEmail = agent.email;
              }
            }
          } catch (tokenError) {
          }
        }
      }
      
      // If we have agent info, set it
      if (agentId) {
        requestData.createdByAgent = new mongoose.Types.ObjectId(agentId);
        requestData.createdBy = agentId;
        if (agentEmail) {
          requestData.createdByEmail = agentEmail;
        }
      } else {
        // Fallback: Try to find agent from customerUserId (the client's createdByAgent)
        try {
          const client = await User.findById(customerUserId);
          if (client && client.createdByAgent) {
            requestData.createdByAgent = client.createdByAgent;
            const agent = await User.findById(client.createdByAgent);
            if (agent) {
              requestData.createdBy = (agent._id as mongoose.Types.ObjectId).toString();
              requestData.createdByEmail = agent.email;
            }
          }
        } catch (error) {
        }
      }
    }
    
    const actorAttr = await buildActorAttribution((req as any).user);
    if (actorAttr) {
      requestData.submittedBy = actorAttr;
      requestData.lastUpdatedBy = actorAttr;
    }

    // Scope request to specific company(ies):
    // 1) If created by a company or sub-agent -> STRICTLY scope to that company ONLY
    // 2) If user selected specific targetCompanyIds -> scope to those companies ONLY
    const reqUserRole = String((req as any).user?.role || '');
    if (reqUserRole === 'company' || reqUserRole === 'company_agent') {
      const ownCompanyId = getEffectiveCompanyId((req as any).user);
      requestData.targetCompanyIds = ownCompanyId ? [ownCompanyId] : [];
    } else if (Array.isArray(req.body?.targetCompanyIds)) {
      const cleanIds = req.body.targetCompanyIds
        .map((id: any) => String(id || '').trim())
        .filter((id: string) => id.length > 0);
      requestData.targetCompanyIds = Array.from(new Set(cleanIds));
    } else {
      requestData.targetCompanyIds = [];
    }

    const propertyRequest = await HomepagePropertyRequest.create(requestData);

    // Create notifications & collect unique emails ONLY for targeted companies (or all companies if untargeted)
    const companyEmailSet = new Set<string>();
    try {
      const targetedIds: string[] = Array.isArray(requestData.targetCompanyIds) ? requestData.targetCompanyIds : [];
      const companyUserQuery: any =
        targetedIds.length > 0
          ? { $or: [{ role: 'admin' }, { role: 'company', _id: { $in: targetedIds } }] }
          : { role: { $in: ['admin', 'company'] } };
      const companyDocQuery: any =
        targetedIds.length > 0 ? { user: { $in: targetedIds } } : {};

      const [recipients, companies] = await Promise.all([
        User.find(companyUserQuery).select('_id email role').lean(),
        Company.find(companyDocQuery).select('email').lean(),
      ]);

      recipients.forEach((u: any) => {
        if (u.role === 'company' && u.email && String(u.email).includes('@')) {
          companyEmailSet.add(String(u.email).trim().toLowerCase());
        }
      });
      companies.forEach((c: any) => {
        if (c.email && String(c.email).includes('@')) {
          companyEmailSet.add(String(c.email).trim().toLowerCase());
        }
      });

      const locationLabel = [propertyRequest.prefecture, propertyRequest.city].filter(Boolean).join(', ');
      const notificationPromises = recipients.map((recipient: any) =>
        Notification.create({
          userId: recipient._id,
          title: 'New Property Request',
          message: `${propertyRequest.customerName || 'A user'} submitted a new property request${locationLabel ? ` in ${locationLabel}` : ''}`,
          type: 'property_request',
          category: 'property_request',
          priority: 'medium',
          status: 'unread',
          relatedRequestId: propertyRequest._id as Types.ObjectId,
          metadata: {
            requestId: String(propertyRequest._id),
            customerName: propertyRequest.customerName,
            prefecture: propertyRequest.prefecture,
            city: propertyRequest.city,
            stationName: propertyRequest.stationName,
            rentBudget: propertyRequest.rentBudget,
            source: 'homepage'
          }
        })
      );
      await Promise.all(notificationPromises);
    } catch (notifError) {
      console.error('⚠️ Error creating notifications:', notifError);
    }

    const companyEmails = Array.from(companyEmailSet);

    // Emit real-time Socket.IO notification to admins and companies
    try {
      const io = getSocketIO();
      const payload = {
        type: 'property_request_created',
        requestId: propertyRequest._id,
        customerName: propertyRequest.customerName,
        prefecture: propertyRequest.prefecture,
        city: propertyRequest.city,
        message: `New property request from ${propertyRequest.customerName || 'User'}${propertyRequest.city ? ` in ${propertyRequest.city}` : ''}`,
        timestamp: new Date().toISOString()
      };
      io.to('role_admin').emit('notification', payload);
      io.to('role_company').emit('notification', payload);
    } catch (socketError) {
      console.error('⚠️ Error emitting Socket.IO notification:', socketError);
    }

    res.status(201).json({
      success: true,
      message: 'Property request submitted successfully and sent to all companies',
      data: propertyRequest,
      companyEmails,
      notifiedCompaniesCount: companyEmails.length
    });
  } catch (error: any) {
    console.error('createHomepagePropertyRequest error:', error);
    console.error('Error details:', {
      message: error.message,
      stack: error.stack,
      name: error.name
    });
    res.status(500).json({
      success: false,
      message: 'Failed to submit property request',
      error: error.message
    });
  }
};

// Get homepage property requests for a specific user
export const getUserHomepagePropertyRequests = async (req: AuthedRequest, res: Response) => {
  try {
    // Handle different token formats (id, userId, _id)
    const userId = req.user?.id || req.user?.userId || req.user?._id;
    
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'User not authenticated'
      });
    }

    // Get user's email from database to ensure we filter correctly
    const user = await User.findById(userId);
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Filter by customerId, customerUserId, or customerEmail and exclude cancelled
    const userIdStr = String(userId);
    const filter: any = {
      status: { $ne: 'cancelled' },
      $or: [
        { customerId: userIdStr },
        { customerUserId: userIdStr },
        { customerEmail: user.email?.toLowerCase() },
        { customerEmail: user.email }
      ]
    };

    const propertyRequests = await HomepagePropertyRequest.find(filter)
      .sort({ createdAt: -1 })
      .populate('assignedAgent', 'name email')
      .populate('assignedCompany', 'name')
      .lean();

    const allTargetIds = Array.from(
      new Set(
        propertyRequests
          .flatMap((r: any) => (Array.isArray(r.targetCompanyIds) ? r.targetCompanyIds : []))
          .map((id: any) => String(id || '').trim())
          .filter((id: string) => id.length === 24 && mongoose.Types.ObjectId.isValid(id))
      )
    );

    const companyMap = new Map<string, { id: string; name: string; country?: string }>();
    if (allTargetIds.length > 0) {
      const [companyUsers, companyDocs] = await Promise.all([
        User.find({ _id: { $in: allTargetIds } }).select('_id name country').lean(),
        Company.find({ user: { $in: allTargetIds } }).select('user name country').lean(),
      ]);
      companyUsers.forEach((u: any) => {
        companyMap.set(String(u._id), {
          id: String(u._id),
          name: u.name || 'Partner Company',
          country: u.country || '',
        });
      });
      companyDocs.forEach((c: any) => {
        const uid = String(c.user || '');
        const existing = companyMap.get(uid);
        companyMap.set(uid, {
          id: uid,
          name: c.name || existing?.name || 'Partner Company',
          country: c.country || existing?.country || '',
        });
      });
    }

    const userAvatar = (user as any).avatar || (user as any).profileImage || (user as any).photo || '';

    res.json({
      success: true,
      data: propertyRequests.map((r: any) => ({
        ...r,
        customerAvatar: userAvatar,
        targetCompanies: (Array.isArray(r.targetCompanyIds) ? r.targetCompanyIds : [])
          .map((id: any) => companyMap.get(String(id)))
          .filter(Boolean),
      })),
    });
  } catch (error: any) {
    console.error('getUserHomepagePropertyRequests error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch user property requests',
      error: error.message
    });
  }
};

// Get all active homepage property requests for a company (excluding ones ignored by this company unless includeIgnored=true)
export const getCompanyHomepagePropertyRequests = async (req: AuthedRequest, res: Response) => {
  try {
    const companyUserId = getEffectiveCompanyId(req.user);
    if (!companyUserId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }
    const includeIgnored = String(req.query.includeIgnored || 'false').toLowerCase() === 'true';

    const allRequests = await HomepagePropertyRequest.find({
      status: { $ne: 'cancelled' },
      $or: [
        { targetCompanyIds: { $exists: false } },
        { targetCompanyIds: { $size: 0 } },
        { targetCompanyIds: companyUserId },
      ],
    })
      .sort({ createdAt: -1 })
      .lean();

    // Look up requesting users' profile avatars
    const customerIds = Array.from(
      new Set(
        allRequests
          .map((r: any) => String(r.customerId || r.customerUserId || '').trim())
          .filter((id) => id.length === 24 && mongoose.Types.ObjectId.isValid(id))
      )
    );
    const customerEmails = Array.from(
      new Set(
        allRequests
          .map((r: any) => String(r.customerEmail || '').trim().toLowerCase())
          .filter((e) => e.includes('@'))
      )
    );
    const matchedUsers = await User.find({
      $or: [
        ...(customerIds.length > 0 ? [{ _id: { $in: customerIds } }] : []),
        ...(customerEmails.length > 0 ? [{ email: { $in: customerEmails } }] : []),
      ],
    })
      .select('_id email avatar profileImage photo')
      .lean();

    const avatarById = new Map<string, string>();
    const avatarByEmail = new Map<string, string>();
    matchedUsers.forEach((u: any) => {
      const pic = u.avatar || u.profileImage || u.photo || '';
      if (pic) {
        avatarById.set(String(u._id), pic);
        if (u.email) avatarByEmail.set(String(u.email).toLowerCase(), pic);
      }
    });

    const filtered = includeIgnored
      ? allRequests
      : allRequests.filter((r: any) => !Array.isArray(r.ignoredBy) || !r.ignoredBy.includes(companyUserId));

    const ignoredCount = allRequests.filter(
      (r: any) => Array.isArray(r.ignoredBy) && r.ignoredBy.includes(companyUserId)
    ).length;

    res.json({
      success: true,
      data: filtered.map((r: any) => {
        const cid = String(r.customerId || r.customerUserId || '').trim();
        const cemail = String(r.customerEmail || '').trim().toLowerCase();
        const customerAvatar = avatarById.get(cid) || avatarByEmail.get(cemail) || '';
        const isAcceptedByMe =
          Array.isArray(r.acceptedBy) &&
          r.acceptedBy.some((a: any) => String(a.companyId) === companyUserId);
        return {
          ...r,
          customerAvatar,
          isIgnored: Array.isArray(r.ignoredBy) && r.ignoredBy.includes(companyUserId),
          isAcceptedByMe,
        };
      }),
      meta: {
        totalActive: allRequests.length - ignoredCount,
        ignoredCount,
      },
    });
  } catch (error: any) {
    console.error('getCompanyHomepagePropertyRequests error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch company property requests',
      error: error.message,
    });
  }
};

// Toggle ignore status for a homepage property request (per-company)
export const toggleIgnoreHomepagePropertyRequest = async (req: AuthedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const companyUserId = getEffectiveCompanyId(req.user);
    if (!companyUserId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const request = await HomepagePropertyRequest.findById(id);
    if (!request) {
      return res.status(404).json({ success: false, message: 'Property request not found' });
    }
    if ((req.user as any)?.role === 'company_agent') {
      const permCheck = await checkSubAgentResourceAccess({
        user: req.user,
        resourceType: 'property_request',
        resourceId: String(request._id),
        ownerUserIds: [(request as any).submittedBy?.userId],
        requiredAction: 'approve',
      });
      if (!permCheck.allowed) {
        return res.status(403).json({ success: false, code: 'PERMISSION_REQUIRED', message: permCheck.message });
      }
    }

    const shouldIgnore = req.body?.ignore !== undefined ? Boolean(req.body.ignore) : !(request.ignoredBy || []).includes(companyUserId);

    const updated = await HomepagePropertyRequest.findByIdAndUpdate(
      id,
      shouldIgnore
        ? { $addToSet: { ignoredBy: companyUserId } }
        : { $pull: { ignoredBy: companyUserId } },
      { new: true }
    ).lean();

    await logActivity({
      actorId: companyUserId,
      actorRole: 'company',
      actorName: (req.user as any)?.name || (req.user as any)?.email || 'Company',
      targetUserId: (updated as any)?.userId,
      targetCompanyId: companyUserId,
      category: 'property_request',
      action: shouldIgnore ? 'ignored' : 'restored',
      title: shouldIgnore ? 'Property Request Ignored' : 'Property Request Restored',
      description: `${shouldIgnore ? 'Ignored' : 'Restored'} property request from ${(updated as any)?.customerName || 'Customer'}.`,
      referenceId: String(id).slice(-8).toUpperCase(),
    });

    res.json({
      success: true,
      message: shouldIgnore ? 'Property request ignored' : 'Property request restored',
      data: updated,
    });
  } catch (error: any) {
    console.error('toggleIgnoreHomepagePropertyRequest error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to update ignore status',
      error: error.message,
    });
  }
};

// Accept a homepage property request on behalf of the logged-in company
export const acceptCompanyHomepagePropertyRequest = async (req: AuthedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const companyUserId = getEffectiveCompanyId(req.user);
    if (!companyUserId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const request = await HomepagePropertyRequest.findById(id);
    if (!request) {
      return res.status(404).json({ success: false, message: 'Property request not found' });
    }
    if ((req.user as any)?.role === 'company_agent') {
      const permCheck = await checkSubAgentResourceAccess({
        user: req.user,
        resourceType: 'property_request',
        resourceId: String(request._id),
        ownerUserIds: [(request as any).submittedBy?.userId],
        requiredAction: 'approve',
      });
      if (!permCheck.allowed) {
        return res.status(403).json({ success: false, code: 'PERMISSION_REQUIRED', message: permCheck.message });
      }
    }

    const companyUser = await User.findById(companyUserId).select('name email').lean();
    const companyDoc = await Company.findOne({ user: companyUserId }).select('name email').lean();
    const companyName = (companyDoc as any)?.name || (companyUser as any)?.name || 'Partner Company';
    const companyEmail = (companyDoc as any)?.email || (companyUser as any)?.email || '';

    const alreadyAccepted = (request.acceptedBy || []).some(
      (a: any) => String(a.companyId) === companyUserId
    );

    const updateOps: any = {
      $pull: { ignoredBy: companyUserId },
      $set: { status: request.status === 'pending' ? 'in_progress' : request.status },
    };
    if (!alreadyAccepted) {
      updateOps.$push = {
        acceptedBy: {
          companyId: companyUserId,
          companyName,
          companyEmail,
          acceptedAt: new Date(),
        },
      };
    }

    const updated = await HomepagePropertyRequest.findByIdAndUpdate(id, updateOps, { new: true }).lean();

    await logActivity({
      actorId: companyUserId,
      actorRole: 'company',
      actorName: companyName,
      targetUserId: (request as any)?.userId,
      targetCompanyId: companyUserId,
      category: 'property_request',
      action: 'accepted',
      title: 'Property Request Accepted',
      description: `${companyName} accepted property request from ${(request as any)?.customerName || 'Customer'}.`,
      referenceId: String(id).slice(-8).toUpperCase(),
    });

    res.json({
      success: true,
      message: 'Property request accepted successfully',
      data: updated,
      company: { name: companyName, email: companyEmail },
    });
  } catch (error: any) {
    console.error('acceptCompanyHomepagePropertyRequest error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to accept property request',
      error: error.message,
    });
  }
};

// Get all homepage property requests (Admin only)
export const getAllHomepagePropertyRequests = async (req: AuthedRequest, res: Response) => {
  try {
    const { page = 1, limit, status, city, source } = req.query;
    // Default was 10 which caused the admin UI to only ever show 10.
    // Allow higher limits but clamp to protect the DB.
    const limitNumRaw = typeof limit === 'undefined' ? 1000 : Number(limit);
    const limitNum = Number.isFinite(limitNumRaw) ? Math.min(Math.max(1, limitNumRaw), 5000) : 1000;
    const skip = (Number(page) - 1) * limitNum;

    const filter: any = {};
    if (status) filter.status = status;
    if (city) filter.city = new RegExp(city as string, 'i');
    if (source) filter.source = source;

    const propertyRequests = await HomepagePropertyRequest.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .populate('assignedAgent', 'name email')
      .populate('createdByAgent', 'name email')
      .populate('assignedCompany', 'name');

    const total = await HomepagePropertyRequest.countDocuments(filter);

    res.json({
      success: true,
      data: propertyRequests,
      pagination: {
        page: Number(page),
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum)
      }
    });
  } catch (error: any) {
    console.error('getAllHomepagePropertyRequests error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch property requests',
      error: error.message
    });
  }
};

// Get homepage property request by ID
export const getHomepagePropertyRequestById = async (req: AuthedRequest, res: Response) => {
  try {
    const { id } = req.params;

    const propertyRequest = await HomepagePropertyRequest.findById(id)
      .populate('assignedAgent', 'name email')
      .populate('assignedCompany', 'name');

    if (!propertyRequest) {
      return res.status(404).json({
        success: false,
        message: 'Property request not found'
      });
    }

    res.json({
      success: true,
      data: propertyRequest
    });
  } catch (error: any) {
    console.error('getHomepagePropertyRequestById error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch property request',
      error: error.message
    });
  }
};

// Update homepage property request (Company / Admin / Agent)
export const updateHomepagePropertyRequest = async (req: AuthedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const updateData = { ...req.body };

    // Don't allow overwriting immutable metadata
    delete updateData._id;
    delete updateData.requestDate;
    delete updateData.source;

    if ((req as any).user?.role === 'company_agent') {
      const existingReq: any = await HomepagePropertyRequest.findById(id).select('submittedBy').lean();
      if (existingReq) {
        const permCheck = await checkSubAgentResourceAccess({
          user: (req as any).user,
          resourceType: 'property_request',
          resourceId: String(id),
          ownerUserIds: [existingReq.submittedBy?.userId],
          requiredAction: 'edit',
        });
        if (!permCheck.allowed) {
          return res.status(403).json({ success: false, code: 'PERMISSION_REQUIRED', message: permCheck.message });
        }
      }
    }

    // Allow updating customerName when editing on behalf of user, but keep customerId / customerEmail intact unless explicitly reassigned via targetUserId
    if (updateData.targetUserId) {
      const targetUser: any = await User.findById(updateData.targetUserId).select('_id name email').lean().catch(() => null);
      if (targetUser) {
        updateData.customerId = String(targetUser._id);
        updateData.customerUserId = String(targetUser._id);
        if (!updateData.customerName) updateData.customerName = targetUser.name;
        updateData.customerEmail = targetUser.email;
      }
      delete updateData.targetUserId;
    } else {
      delete updateData.customerId;
      delete updateData.customerEmail;
    }

    const propertyRequest = await HomepagePropertyRequest.findByIdAndUpdate(
      id,
      updateData,
      { new: true, runValidators: true }
    ).populate('assignedAgent', 'name email')
     .populate('assignedCompany', 'name');

    if (!propertyRequest) {
      return res.status(404).json({
        success: false,
        message: 'Property request not found'
      });
    }

    res.json({
      success: true,
      message: 'Property request updated successfully',
      data: propertyRequest
    });
  } catch (error: any) {
    console.error('updateHomepagePropertyRequest error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to update property request',
      error: error.message
    });
  }
};

// Delete user's own homepage property request
export const deleteUserHomepagePropertyRequest = async (req: AuthedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id || req.user?.userId || req.user?._id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'User not authenticated'
      });
    }

    // Get user's email from database to ensure we verify ownership correctly
    const user = await User.findById(userId);
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Find the property request
    const propertyRequest = await HomepagePropertyRequest.findById(id);

    if (!propertyRequest) {
      return res.status(404).json({
        success: false,
        message: 'Property request not found'
      });
    }

    // Verify that the user owns this request
    const isOwner = 
      propertyRequest.customerId?.toString() === userId.toString() ||
      propertyRequest.customerUserId?.toString() === userId.toString() ||
      propertyRequest.customerEmail?.toLowerCase() === user.email?.toLowerCase();

    if (!isOwner) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to delete this property request'
      });
    }

    // Delete the property request
    await HomepagePropertyRequest.findByIdAndDelete(id);

    res.json({
      success: true,
      message: 'Property request deleted successfully'
    });
  } catch (error: any) {
    console.error('deleteUserHomepagePropertyRequest error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to delete property request',
      error: error.message
    });
  }
};

// Delete homepage property request (Admin only)
export const deleteHomepagePropertyRequest = async (req: AuthedRequest, res: Response) => {
  try {
    const { id } = req.params;

    if ((req as any).user?.role === 'company_agent') {
      const existingReq: any = await HomepagePropertyRequest.findById(id).select('submittedBy').lean();
      if (existingReq) {
        const permCheck = await checkSubAgentResourceAccess({
          user: (req as any).user,
          resourceType: 'property_request',
          resourceId: String(id),
          ownerUserIds: [existingReq.submittedBy?.userId],
          requiredAction: 'delete',
        });
        if (!permCheck.allowed) {
          return res.status(403).json({ success: false, code: 'PERMISSION_REQUIRED', message: permCheck.message });
        }
      }
    }

    const propertyRequest = await HomepagePropertyRequest.findByIdAndDelete(id);

    if (!propertyRequest) {
      return res.status(404).json({
        success: false,
        message: 'Property request not found'
      });
    }

    res.json({
      success: true,
      message: 'Property request deleted successfully'
    });
  } catch (error: any) {
    console.error('deleteHomepagePropertyRequest error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to delete property request',
      error: error.message
    });
  }
};

// Get homepage property request stats (Admin only)
export const getHomepagePropertyRequestStats = async (req: AuthedRequest, res: Response) => {
  try {
    const totalRequests = await HomepagePropertyRequest.countDocuments();
    const pendingRequests = await HomepagePropertyRequest.countDocuments({ status: 'pending' });
    const assignedRequests = await HomepagePropertyRequest.countDocuments({ status: 'assigned' });
    const inProgressRequests = await HomepagePropertyRequest.countDocuments({ status: 'in_progress' });
    const completedRequests = await HomepagePropertyRequest.countDocuments({ status: 'completed' });

    // Get requests by city
    const cityStats = await HomepagePropertyRequest.aggregate([
      {
        $group: {
          _id: '$city',
          count: { $sum: 1 }
        }
      },
      {
        $sort: { count: -1 }
      },
      {
        $limit: 10
      }
    ]);

    // Get requests by residents type
    const residentsStats = await HomepagePropertyRequest.aggregate([
      {
        $group: {
          _id: '$residents',
          count: { $sum: 1 }
        }
      },
      {
        $sort: { count: -1 }
      }
    ]);

    // Get recent requests (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const recentRequests = await HomepagePropertyRequest.countDocuments({
      createdAt: { $gte: sevenDaysAgo }
    });

    res.json({
      success: true,
      data: {
        total: totalRequests,
        pending: pendingRequests,
        assigned: assignedRequests,
        inProgress: inProgressRequests,
        completed: completedRequests,
        recent: recentRequests,
        cityBreakdown: cityStats,
        residentsBreakdown: residentsStats
      }
    });
  } catch (error: any) {
    console.error('getHomepagePropertyRequestStats error:', error.message);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch property request stats',
      error: error.message
    });
  }
};

