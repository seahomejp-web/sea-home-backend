import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/user.model';
import Company from '../models/company.model';
import { uploadToLocal } from '../utils/uploadToLocal';
import { uploadImageToCloudinary } from '../utils/cloudinary';

export const getUsers = async (_req: Request, res: Response) => {
  try {
    const users = await User.find({ deletedAt: null });
    res.json({ success: true, data: users });
  } catch {
    res.status(500).json({ message: 'Failed to fetch users' });
  }
};

export const getUserProfile = async (req: Request, res: Response) => {
  try {
    const userObj = (req as any).user;
    const userId = userObj?.id || userObj?.userId || userObj?._id;
    
    if (!userId) {
      console.warn('⚠️ No user ID found in request');
      return res.status(401).json({ 
        success: false, 
        message: 'User not authenticated' 
      });
    }

    // Convert userId to string if it's an ObjectId
    const userIdString = userId.toString ? userId.toString() : String(userId);
    
    const user = await User.findById(userIdString)
      .select('-password -otp -otpExpiry -resetToken -resetTokenExpiry')
      .lean()
      .exec();
    
    if (!user) {
      console.warn(`⚠️ User not found for ID: ${userIdString}`);
      return res.status(404).json({ 
        success: false, 
        message: 'User not found' 
      });
    }
    res.json({ 
      success: true, 
      data: user 
    });
  } catch (error: any) {
    console.error('❌ Get user profile error:', error);
    console.error('❌ Error message:', error.message);
    console.error('❌ Error stack:', error.stack);
    console.error('❌ Error name:', error.name);
    
    // Check if it's a MongoDB connection error
    if (error.name === 'MongoServerError' || error.message?.includes('Mongo')) {
      console.error('❌ MongoDB connection error detected');
      return res.status(500).json({ 
        success: false, 
        message: 'Database connection error. Please try again later.',
        error: 'Database error'
      });
    }
    
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch user profile',
      error: error.message || 'Unknown error'
    });
  }
};

export const updateOwnUserProfile = async (req: Request, res: Response) => {
  try {
    const requester = (req as any).user;
    const userId = requester?.id || requester?.userId || requester?._id;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'User not authenticated' });
    }

    const updateData: { name?: string; phone?: string; preferredLanguage?: 'en' | 'ja' } = {};
    if (req.body?.preferredLanguage === 'en' || req.body?.preferredLanguage === 'ja') {
      updateData.preferredLanguage = req.body.preferredLanguage;
    }
    if (req.body?.name !== undefined) {
      if (typeof req.body.name !== 'string' || !req.body.name.trim()) {
        return res.status(400).json({ success: false, message: 'Name must not be empty' });
      }
      updateData.name = req.body.name.trim();
    }
    if (req.body?.phone !== undefined) {
      if (typeof req.body.phone !== 'string') {
        return res.status(400).json({ success: false, message: 'Phone must be a string' });
      }
      updateData.phone = req.body.phone.trim();
    }
    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({ success: false, message: 'No editable fields provided' });
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { $set: updateData },
      { new: true, runValidators: true }
    ).select('-password -otp -otpExpiry -resetToken -resetTokenExpiry');

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    return res.json({ success: true, data: user, message: 'Profile updated successfully' });
  } catch (error: any) {
    console.error('Update own user profile error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update profile' });
  }
};

export const changePassword = async (req: Request, res: Response) => {
  try {
    const requester = (req as any).user;
    const userId = requester?.id || requester?.userId;
    const { currentPassword, newPassword } = req.body || {};

    if (!userId) {
      return res.status(401).json({ success: false, message: 'User not authenticated' });
    }
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || newPassword.length < 8) {
      return res.status(400).json({ success: false, message: 'Enter your current password and a new password of at least 8 characters' });
    }

    const user = await User.findById(userId);
    if (!user || user.deletedAt) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    if (!(await bcrypt.compare(currentPassword, user.password))) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect' });
    }
    if (await bcrypt.compare(newPassword, user.password)) {
      return res.status(400).json({ success: false, message: 'Choose a password different from your current password' });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();
    return res.json({ success: true, message: 'Password changed successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    return res.status(500).json({ success: false, message: 'Failed to change password' });
  }
};

export const uploadUserAvatar = async (req: Request, res: Response) => {
  try {
    const requester = (req as any).user;
    const requesterId = requester?.id || requester?.userId;
    const { id } = req.params;

    if (!requesterId || (String(requesterId) !== id && requester?.role !== 'admin')) {
      return res.status(403).json({ success: false, message: 'You can only update your own avatar' });
    }
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Choose an image to upload' });
    }
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(req.file.mimetype)) {
      return res.status(400).json({ success: false, message: 'Upload a JPG, PNG, WEBP, or GIF image' });
    }

    const user = await User.findById(id);
    if (!user || user.deletedAt) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const avatarUrl = await uploadImageToCloudinary(
      req.file.buffer,
      req.file.originalname,
      req.file.mimetype,
      'profiles'
    );
    user.avatar = avatarUrl;
    await user.save();

    return res.json({ success: true, message: 'Avatar uploaded successfully', data: { avatarUrl, avatar: avatarUrl } });
  } catch (error) {
    console.error('Upload user avatar error:', error);
    return res.status(500).json({ success: false, message: 'Failed to upload avatar' });
  }
};

export const softDeleteUser = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await User.findByIdAndUpdate(id, { deletedAt: new Date() });
    res.json({ message: 'User soft deleted' });
  } catch {
    res.status(500).json({ message: 'Failed to delete user' });
  }
};

export const getAgents = async (_req: Request, res: Response) => {
  try {
    
    const agents = await User.find({ 
      role: { $in: ['agent', 'company'] }, 
      deletedAt: null 
    })
      .select('_id name email phone address country role avatar bio specializations languages rating stats portfolio')
      .lean()
      .exec();
    
    // Merge Company logo/address fallback and active company sub-agents
    const safeAgents = Array.isArray(agents) ? agents : [];
    const userIds = safeAgents.map((a: any) => a._id);
    const [companies, subAgents] = userIds.length > 0
      ? await Promise.all([
          Company.find({ user: { $in: userIds } }).select('user logo address name country').lean(),
          User.find({
            role: 'company_agent',
            parentCompanyId: { $in: userIds },
            isActive: { $ne: false },
            deletedAt: null,
          })
            .select('_id name email phone address country position bio specializations languages languageSkills avatar parentCompanyId')
            .sort({ createdAt: -1 })
            .lean(),
        ])
      : [[], []];

    const companyByUser = new Map<string, any>();
    companies.forEach((c: any) => {
      if (c?.user) companyByUser.set(String(c.user), c);
    });

    const subAgentsByCompany = new Map<string, any[]>();
    (subAgents as any[]).forEach((sa: any) => {
      const pid = String(sa.parentCompanyId || '');
      if (!pid) return;
      const list = subAgentsByCompany.get(pid) || [];
      list.push({
        _id: sa._id,
        name: sa.name,
        email: sa.email,
        phone: sa.phone || '',
        address: sa.address || '',
        country: sa.country || '',
        position: sa.position || 'Sub-Agent',
        bio: sa.bio || '',
        specializations: Array.isArray(sa.specializations) ? sa.specializations : [],
        languages: Array.isArray(sa.languages) ? sa.languages : [],
        languageSkills: Array.isArray(sa.languageSkills) ? sa.languageSkills : [],
        avatar: sa.avatar || null,
      });
      subAgentsByCompany.set(pid, list);
    });

    const enrichedAgents = safeAgents.map((a: any) => {
      const comp = companyByUser.get(String(a._id));
      const resolvedLogo = (a.avatar && String(a.avatar).startsWith('http'))
        ? a.avatar
        : (comp?.logo || a.avatar || '');
      return {
        ...a,
        avatar: resolvedLogo,
        logo: resolvedLogo,
        address: comp?.address || a.address || a.portfolio?.location || '',
        country: comp?.country || a.country || '',
        subAgents: subAgentsByCompany.get(String(a._id)) || [],
      };
    });

    res.json({ 
      success: true, 
      data: enrichedAgents 
    });
  } catch (error: any) {
    console.error('❌ Get agents error:', error);
    console.error('❌ Error stack:', error.stack);
    // Return empty array instead of failing completely
    res.json({ 
      success: true, 
      data: [],
      message: 'No agents found or error occurred'
    });
  }
};

// Generate SeaHome credentials for a user
export const generateSeaHomeCredentials = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const requesterId = (req as any).user?.id;
    if (!requesterId || requesterId !== id) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const user = await User.findById(id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    if (user.seahomeEmail && user.seahomeId) {
      return res.json({ success: true, data: { seahomeEmail: user.seahomeEmail, seahomeId: user.seahomeId } });
    }

    // Simple generator (replace with real provisioning later)
    const base = user.name?.toLowerCase().replace(/[^a-z0-9.]/g, '.') || 'user';
    const unique = Math.random().toString(36).slice(2, 7);
    const seahomeEmail = `${base}.${unique}@seahomenet.com`;
    const seahomeId = `SHN-${Date.now().toString().slice(-6)}-${unique.toUpperCase()}`;

    user.seahomeEmail = seahomeEmail;
    user.seahomeId = seahomeId;
    await user.save();

    res.json({ success: true, data: { seahomeEmail, seahomeId } });
  } catch (error) {
    console.error('❌ generateSeaHomeCredentials error:', error);
    res.status(500).json({ success: false, message: 'Failed to generate SeaHome email' });
  }
};

// Change SeaHome email name
// Check if SeaHome email is available
export const checkSeahomeEmailAvailability = async (req: Request, res: Response) => {
  try {
    const { emailName } = req.body as { emailName: string };
    
    if (!emailName || !/^[a-zA-Z0-9.]{3,20}$/.test(emailName)) {
      return res.json({ success: true, available: false });
    }

    const email = `${emailName}@seahomenet.com`;

    // Check if the email is already in use by another user
    const existingUser = await User.findOne({ 
      seahomeEmail: email,
      deletedAt: null
    });

    res.json({ 
      success: true, 
      available: !existingUser 
    });
  } catch (error) {
    console.error('❌ checkSeahomeEmailAvailability error:', error);
    res.json({ success: true, available: true }); // Default to available on error
  }
};

// Search users by email (for autocomplete)
export const searchUsersByEmail = async (req: Request, res: Response) => {
  try {
    const { query } = req.query;
    
    if (!query || typeof query !== 'string' || query.length < 1) {
      return res.json({ 
        success: true, 
        data: [] 
      });
    }

    let searchQuery = query.toLowerCase().trim();
    
    // If query doesn't contain @, assume it's a partial email name
    // If it contains @, search for full email match
    let emailRegex: any;
    if (searchQuery.includes('@')) {
      // Full email search
      emailRegex = { $regex: searchQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    } else {
      // Partial email name search - match beginning of email name
      emailRegex = { $regex: `^${searchQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, $options: 'i' };
    }
    
    // Search for users with seahomeEmail matching the query
    const users = await User.find({
      $or: [
        { seahomeEmail: emailRegex },
        { email: emailRegex }
      ],
      deletedAt: null,
      seahomeEmail: { $ne: null } // Only users with seahomeEmail
    })
    .select('name email seahomeEmail role')
    .limit(10)
    .sort({ seahomeEmail: 1 });

    // Format results for autocomplete
    const results = users.map(user => ({
      value: user.seahomeEmail || user.email,
      label: `${user.name} (${user.seahomeEmail || user.email})`,
      email: user.seahomeEmail || user.email,
      name: user.name,
      role: user.role
    }));

    res.json({ 
      success: true, 
      data: results 
    });
  } catch (error: any) {
    console.error('❌ searchUsersByEmail error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to search users' 
    });
  }
};

// Find user by seahomeEmail
export const findUserBySeahomeEmail = async (req: Request, res: Response) => {
  try {
    const { email } = req.query;
    
    if (!email || typeof email !== 'string') {
      return res.status(400).json({ 
        success: false, 
        message: 'Email parameter is required' 
      });
    }

    // Check if it's a seahomenet.com email
    if (!email.includes('@seahomenet.com')) {
      return res.status(400).json({ 
        success: false, 
        message: 'Only @seahomenet.com emails are supported' 
      });
    }

    const user = await User.findOne({ 
      seahomeEmail: email.toLowerCase(),
      deletedAt: null
    }).select('-password -otp -otpExpiry -resetToken -resetTokenExpiry');

    if (!user) {
      return res.status(404).json({ 
        success: false, 
        message: 'User with this SeaHome email not found' 
      });
    }

    res.json({ 
      success: true, 
      data: user 
    });
  } catch (error: any) {
    console.error('❌ findUserBySeahomeEmail error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to find user by email' 
    });
  }
};

export const changeSeaHomeEmail = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const requesterId = (req as any).user?.id;
    if (!requesterId || requesterId !== id) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const { newEmailName } = req.body as { newEmailName: string };
    if (!newEmailName || !/^[a-zA-Z0-9.]{3,20}$/.test(newEmailName)) {
      return res.status(400).json({ success: false, message: 'Invalid email name' });
    }

    const user = await User.findById(id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    // Check if email has already been changed
    if (user.seahomeEmailChanged) {
      return res.status(400).json({ 
        success: false, 
        message: 'You can only change your SeaHome email once. Your current email is permanent.' 
      });
    }

    // Check if user has a SeaHome email
    if (!user.seahomeEmail) {
      return res.status(400).json({ 
        success: false, 
        message: 'You must create a SeaHome email first before changing it.' 
      });
    }

    const newEmail = `${newEmailName}@seahomenet.com`;

    // Check if the new email is already in use by another user
    const existingUser = await User.findOne({ 
      seahomeEmail: newEmail,
      _id: { $ne: id },
      deletedAt: null
    });

    if (existingUser) {
      return res.status(400).json({ 
        success: false, 
        message: 'This email is already in use by another user. Please choose a different email name.' 
      });
    }

    // Update email and mark as changed
    user.seahomeEmail = newEmail;
    user.seahomeEmailChanged = true;
    await user.save();

    res.json({ 
      success: true, 
      data: { 
        seahomeEmail: user.seahomeEmail, 
        seahomeId: user.seahomeId,
        seahomeEmailChanged: user.seahomeEmailChanged
      } 
    });
  } catch (error: any) {
    console.error('❌ changeSeaHomeEmail error:', error);
    
    // Handle duplicate key error (unique constraint violation)
    if (error.code === 11000 && error.keyPattern?.seahomeEmail) {
      return res.status(400).json({ 
        success: false, 
        message: 'This email is already in use by another user. Please choose a different email name.' 
      });
    }
    
    res.status(500).json({ success: false, message: 'Failed to change SeaHome email' });
  }
};

// Admin: Update user fields (name, email, phone, visaType)
export const updateUser = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const requester = (req as any).user;
    
    // Check if requester is admin
    if (!requester || requester.role !== 'admin') {
      return res.status(403).json({ 
        success: false, 
        message: 'Only admins can update user details' 
      });
    }

    const { name, email, phone, visaType } = req.body;
    
    const user = await User.findById(id);
    if (!user || user.deletedAt) {
      return res.status(404).json({ 
        success: false, 
        message: 'User not found' 
      });
    }

    // Update fields if provided
    if (name !== undefined) user.name = name;
    if (email !== undefined) {
      // Check if email is already in use by another user
      const existingUser = await User.findOne({ 
        email: email.toLowerCase(),
        _id: { $ne: id },
        deletedAt: null
      });
      
      if (existingUser) {
        return res.status(400).json({ 
          success: false, 
          message: 'Email is already in use by another user' 
        });
      }
      
      user.email = email.toLowerCase();
    }
    if (phone !== undefined) user.phone = phone;
    if (visaType !== undefined) user.visaType = visaType;

    await user.save();

    // Return updated user without sensitive data
    const updatedUser = await User.findById(id)
      .select('-password -otp -otpExpiry -resetToken -resetTokenExpiry')
      .lean();

    res.json({ 
      success: true, 
      message: 'User updated successfully',
      data: updatedUser
    });
  } catch (error: any) {
    console.error('❌ updateUser error:', error);
    
    // Handle duplicate key error (unique constraint violation)
    if (error.code === 11000 && error.keyPattern?.email) {
      return res.status(400).json({ 
        success: false, 
        message: 'Email is already in use by another user' 
      });
    }
    
    res.status(500).json({ 
      success: false, 
      message: 'Failed to update user' 
    });
  }
};

// Search registered customer (role: 'user') accounts for Company / Admin / Agent workflows
export const searchCustomers = async (req: Request, res: Response) => {
  try {
    const requester = (req as any).user;
    if (!requester || !['company', 'company_agent', 'admin', 'agent'].includes(String(requester.role || ''))) {
      return res.status(403).json({ success: false, message: 'Company, agent, or admin access required' });
    }

    const q = String(req.query.q || '').trim();
    const filter: any = {
      role: 'user',
      deletedAt: null,
    };

    if (q) {
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [
        { name: regex },
        { email: regex },
        { phone: regex },
      ];
    }

    const users = await User.find(filter)
      .select('_id name email phone avatar profilePicture photo country')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    return res.json({ success: true, data: users });
  } catch (error: any) {
    console.error('❌ searchCustomers error:', error);
    return res.status(500).json({ success: false, message: 'Failed to search users' });
  }
};
