import { Request, Response } from 'express';
import ApartmentApplication from '../models/apartment-application.model';
import Apartment from '../models/apartment.model';

export const createApartmentApplication = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const { apartmentId, personalInfo, employmentInfo, emergencyContactJapan, emergencyContactHomeCountry, documents } = req.body;

    const apartment = await Apartment.findById(apartmentId);
    if (!apartment) return res.status(404).json({ success: false, message: 'Apartment not found' });

    const application = await ApartmentApplication.create({
      user: userId,
      apartment: apartmentId,
      personalInfo,
      employmentInfo,
      emergencyContactJapan,
      emergencyContactHomeCountry,
      documents,
      status: 'pending'
    });

    return res.status(201).json({ success: true, data: application });
  } catch (err) {
    console.error('createApartmentApplication error:', err);
    return res.status(500).json({ success: false, message: 'Failed to create apartment application' });
  }
};

export const getMyApartmentApplications = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const apps = await ApartmentApplication.find({ user: userId })
      .populate('apartment')
      .populate('reviewedBy', 'name email')
      .sort({ createdAt: -1 });
    return res.json({ success: true, data: apps });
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

    // Only allow company role to access this endpoint
    if (user.role !== 'company') {
      return res.status(403).json({ success: false, message: 'Access denied. Company role required.' });
    }

    const userId = user.id || user.userId || user._id;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'User ID not found' });
    }

    console.log('🏢 Fetching apartment applications for company:', userId);

    // First, get all apartments belonging to this company
    const companyApartments = await Apartment.find({ 
      company: userId, 
      deletedAt: null 
    }).select('_id');

    const apartmentIds = companyApartments.map(apt => apt._id);

    if (apartmentIds.length === 0) {
      return res.json({ success: true, data: [] });
    }

    // Find all applications for these apartments
    const apps = await ApartmentApplication.find({ 
      apartment: { $in: apartmentIds } 
    })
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
    
    console.log(`✅ Found ${apps.length} applications for company properties`);
    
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
    const applicantId = String((app.user as any)?._id || app.user || '');
    const apartmentCompanyId = String((app.apartment as any)?.company?._id || (app.apartment as any)?.company || '');
    const canAccess =
      requester?.role === 'admin' ||
      (requester?.role === 'user' && applicantId === requesterId) ||
      (requester?.role === 'company' && apartmentCompanyId === requesterId);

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
    if (requester?.role !== 'admin' && requester?.role !== 'company') {
      return res.status(403).json({ success: false, message: 'Company or admin access required' });
    }

    const existingApplication = await ApartmentApplication.findById(id).populate('apartment', 'company');
    if (!existingApplication) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }

    if (requester.role === 'company') {
      const requesterId = String(requester.id || requester.userId || requester._id || '');
      const apartmentCompanyId = String(
        (existingApplication.apartment as any)?.company?._id ||
        (existingApplication.apartment as any)?.company ||
        ''
      );
      if (apartmentCompanyId !== requesterId) {
        return res.status(403).json({ success: false, message: 'Access denied' });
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
    
    // Only admin can update tracking
    if (user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }
    
    const { id } = req.params;
    const { trackingStage, movingDate, contractStartDate, managementCompanyStatus, guaranteeCompanyStatus } = req.body;
    const updaterId = user.id;

    const updateData: any = {};
    
    if (trackingStage) {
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
    
    if (movingDate) {
      updateData.movingDate = new Date(movingDate);
    }
    
    if (contractStartDate) {
      updateData.contractStartDate = new Date(contractStartDate);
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
      .populate('apartment', 'title location rent layout area images propertyAddress description')
      .populate('reviewedBy', 'name email');

    if (!app) return res.status(404).json({ success: false, message: 'Application not found' });
    
    console.log(`✅ Application ${id} tracking updated to ${trackingStage || 'N/A'} by ${updaterId}`);
    
    return res.json({ success: true, data: app, message: 'Tracking stage updated successfully' });
  } catch (err) {
    console.error('updateApartmentApplicationTracking error:', err);
    return res.status(500).json({ success: false, message: 'Failed to update application tracking' });
  }
};

export const deleteApartmentApplication = async (req: Request, res: Response) => {
  try {
    if ((req as any).user?.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }

    const { id } = req.params;
    const application = await ApartmentApplication.findByIdAndDelete(id);
    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found' });
    }
    return res.json({ success: true });
  } catch (err) {
    console.error('deleteApartmentApplication error:', err);
    return res.status(500).json({ success: false, message: 'Failed to delete application' });
  }
};
