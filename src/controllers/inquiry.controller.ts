import { getEffectiveCompanyId } from '../middleware/auth';
import { Request, Response } from 'express';
import Inquiry from '../models/inquiry.model';
import Apartment from '../models/apartment.model';
import { getSocketIO } from '../utils/socket';

type Role = 'user' | 'company' | 'company_agent' | 'admin' | 'marketing' | 'agent' | 'furniture_vendor';
type AuthedRequest = Request & { user?: { id: string; role: Role } };

const getPagination = (req: Request) => {
  const page = parseInt((req.query.page as string) || '1', 10);
  const limit = parseInt((req.query.limit as string) || '10', 10);
  const skip = (page - 1) * limit;
  return { page, limit, skip };
};

// Create Inquiry (User)
export const createInquiry = async (req: AuthedRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthorized' });

    const { apartmentId, message } = req.body;
    const apartment = await Apartment.findById(apartmentId).select('title company');

    if (!apartment) {
      return res.status(404).json({ message: 'Apartment not found' });
    }

    const inquiry = await Inquiry.create({
      user: req.user.id,
      apartment: apartmentId,
      message,
    });

    // Real-time notifications
    const io = getSocketIO();
    const companyRoom = `user_${apartment.company}`;
    const adminRoom = `role_admin`;

    io.to(companyRoom).emit('notification', {
      type: 'inquiry_created',
      apartmentId,
      inquiryId: inquiry._id,
      message: `A new inquiry was created for apartment "${apartment.title}".`
    });

    io.to(adminRoom).emit('notification', {
      type: 'inquiry_created_admin',
      inquiryId: inquiry._id,
      message: `New inquiry for apartment "${apartment.title}".`
    });

    res.status(201).json({ success: true, data: inquiry });
  } catch (err: any) {
    console.error('createInquiry error:', err.message || err);
    res.status(500).json({ message: 'Failed to create inquiry' });
  }
};

// Get All Inquiries (Admin)
// export const getAllInquiries = async (req: AuthedRequest, res: Response) => {
//   try {
//     if (!req.user || req.user.role !== 'admin') {
//       return res.status(403).json({ message: 'Admin access only' });
//     }

//     const inquiries = await Inquiry.find()
//       .populate('user', 'name email')
//       .populate('apartment', 'title location company');

//     res.json({ success: true, data: inquiries });
//   } catch (err: any) {
//     console.error('getAllInquiries error:', err.message || err);
//     res.status(500).json({ message: 'Failed to fetch inquiries' });
//   }
// };

export const getAllInquiries = async (req: AuthedRequest, res: Response) => {
  try {
    if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'marketing')) {
      return res.status(403).json({ message: 'Admin or Marketing access only' });
    }

    const { status } = req.query;
    const { page, limit, skip } = getPagination(req);

    const filter: any = { deletedAt: null };
    if (status && ['pending', 'replied', 'closed'].includes(status as string)) {
      filter.status = status;
    }

    const [total, inquiries] = await Promise.all([
      Inquiry.countDocuments(filter),
      Inquiry.find(filter)
        .populate('user', 'name email')
        .populate('apartment', 'title location company')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
    ]);

    res.json({
      success: true,
      data: inquiries,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (err: any) {
    console.error('getAllInquiries error:', err.message || err);
    res.status(500).json({ message: 'Failed to fetch inquiries' });
  }
};

// Get Inquiries of Logged-in User
// export const getMyInquiries = async (req: AuthedRequest, res: Response) => {
//   try {
//     if (!req.user) return res.status(401).json({ message: 'Unauthorized' });

//     const inquiries = await Inquiry.find({ user: req.user.id })
//       .populate('apartment', 'title location company');

//     res.json({ success: true, data: inquiries });
//   } catch (err: any) {
//     console.error('getMyInquiries error:', err.message || err);
//     res.status(500).json({ message: 'Failed to fetch inquiries' });
//   }
// };

export const getMyInquiries = async (req: AuthedRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthorized' });

    const { status } = req.query;
    const { page, limit, skip } = getPagination(req);

    const filter: any = { user: req.user.id, deletedAt: null };
    if (status && ['pending', 'replied', 'closed'].includes(status as string)) {
      filter.status = status;
    }

    const [total, inquiries] = await Promise.all([
      Inquiry.countDocuments(filter),
      Inquiry.find(filter)
        .populate('apartment', 'title location company')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
    ]);

    res.json({
      success: true,
      data: inquiries,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (err: any) {
    console.error('getMyInquiries error:', err.message || err);
    res.status(500).json({ message: 'Failed to fetch inquiries' });
  }
};

// Get Inquiries for Company Apartments
// export const getCompanyInquiries = async (req: AuthedRequest, res: Response) => {
//   try {
//     if (!req.user || req.user.role !== 'company') {
//       return res.status(403).json({ message: 'Company access only' });
//     }

//     const inquiries = await Inquiry.find()
//       .populate({
//         path: 'apartment',
//         match: { company: req.user.id },
//         select: 'title location'
//       })
//       .populate('user', 'name email');

//     const companyInquiries = inquiries.filter(i => i.apartment != null);
//     res.json({ success: true, data: companyInquiries });
//   } catch (err: any) {
//     console.error('getCompanyInquiries error:', err.message || err);
//     res.status(500).json({ message: 'Failed to fetch inquiries' });
//   }
// };
export const getCompanyInquiries = async (req: AuthedRequest, res: Response) => {
  try {
    if (!req.user || (req.user.role !== 'company' && req.user.role !== 'company_agent')) {
      return res.status(403).json({ message: 'Company access only' });
    }

    const { status } = req.query;
    const { page, limit, skip } = getPagination(req);

    const companyApartments = await Apartment.find({ company: getEffectiveCompanyId(req.user) }, { _id: 1 });
    const apartmentIds = companyApartments.map((a) => a._id);

    const filter: any = { apartment: { $in: apartmentIds }, deletedAt: null };
    if (status && ['pending', 'replied', 'closed'].includes(status as string)) {
      filter.status = status;
    }

    const [total, inquiries] = await Promise.all([
      Inquiry.countDocuments(filter),
      Inquiry.find(filter)
        .populate('user', 'name email')
        .populate('apartment', 'title location')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
    ]);

    res.json({
      success: true,
      data: inquiries,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (err: any) {
    console.error('getCompanyInquiries error:', err.message || err);
    res.status(500).json({ message: 'Failed to fetch inquiries' });
  }
};

// Update Inquiry Status (Admin or Company)
export const updateInquiryStatus = async (req: AuthedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['pending', 'replied', 'closed'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }

    const inquiry = await Inquiry.findById(id).populate('apartment');
    if (!inquiry) return res.status(404).json({ message: 'Inquiry not found' });

    // Only admin or company/sub-agent that owns the apartment can update
    if (req.user?.role !== 'admin') {
      const apartment = inquiry.apartment as any;
      if (!apartment || apartment.company.toString() !== getEffectiveCompanyId(req.user)) {
        return res.status(403).json({ message: 'Access denied' });
      }
    }

    inquiry.status = status;
    await inquiry.save();

    const io = getSocketIO();
    io.to(`user_${inquiry.user}`).emit('notification', {
      type: 'inquiry_status_updated',
      inquiryId: inquiry._id,
      message: `Your inquiry status is updated to ${status}.`
    });

    res.json({ success: true, data: inquiry });
  } catch (err: any) {
    console.error('updateInquiryStatus error:', err.message || err);
    res.status(500).json({ message: 'Failed to update inquiry' });
  }
};

export const replyToInquiry = async (req: AuthedRequest, res: Response) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthorized' });

    const reply = typeof req.body?.reply === 'string' ? req.body.reply.trim() : '';
    if (!reply) return res.status(400).json({ message: 'Reply is required' });

    const inquiry = await Inquiry.findById(req.params.id).populate('apartment');
    if (!inquiry || inquiry.deletedAt) {
      return res.status(404).json({ message: 'Inquiry not found' });
    }

    if (req.user.role !== 'admin') {
      const apartment = inquiry.apartment as any;
      if (
        (req.user.role !== 'company' && req.user.role !== 'company_agent') ||
        !apartment ||
        apartment.company?.toString() !== getEffectiveCompanyId(req.user)
      ) {
        return res.status(403).json({ message: 'Access denied' });
      }
    }

    inquiry.reply = reply;
    inquiry.repliedAt = new Date();
    inquiry.status = 'replied';
    await inquiry.save();

    const io = getSocketIO();
    io.to(`user_${inquiry.user}`).emit('notification', {
      type: 'inquiry_replied',
      inquiryId: inquiry._id,
      message: 'Your inquiry has received a reply.',
    });

    return res.json({ success: true, data: inquiry });
  } catch (err: any) {
    console.error('replyToInquiry error:', err.message || err);
    return res.status(500).json({ message: 'Failed to reply to inquiry' });
  }
};

// Delete Inquiry (Admin Only)
export const deleteInquiry = async (req: AuthedRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Admin access only' });
    }

    const { id } = req.params;
    const inquiry = await Inquiry.findById(id);
    if (!inquiry || inquiry.deletedAt) {
      return res.status(404).json({ message: 'Inquiry not found' });
    }

    inquiry.deletedAt = new Date();
    await inquiry.save();

    res.json({ success: true, message: 'Inquiry soft deleted' });
  } catch (err: any) {
    console.error('deleteInquiry error:', err.message || err);
    res.status(500).json({ message: 'Failed to delete inquiry' });
  }
};

// Get Inquiry Analytics (Admin)
export const getInquiryAnalytics = async (req: AuthedRequest, res: Response) => {
  try {
    if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'marketing')) {
      return res.status(403).json({ success: false, message: 'Admin or Marketing access only' });
    }

    const totalInquiries = await Inquiry.countDocuments({ deletedAt: null });
    const pendingInquiries = await Inquiry.countDocuments({ status: 'pending', deletedAt: null });
    const repliedInquiries = await Inquiry.countDocuments({ status: 'replied', deletedAt: null });
    const closedInquiries = await Inquiry.countDocuments({ status: 'closed', deletedAt: null });

    // Get inquiries from last 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const recentInquiries = await Inquiry.countDocuments({
      createdAt: { $gte: thirtyDaysAgo },
      deletedAt: null
    });

    res.json({
      success: true,
      data: {
        totalInquiries,
        pendingInquiries,
        repliedInquiries,
        closedInquiries,
        recentInquiries
      }
    });
  } catch (err: any) {
    console.error('getInquiryAnalytics error:', err.message || err);
    res.status(500).json({ 
      success: false,
      message: 'Failed to fetch inquiry analytics',
      error: err.message 
    });
  }
};