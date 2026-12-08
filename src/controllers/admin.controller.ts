import { Request, Response } from 'express';
import User from '../models/user.model';
import Company from '../models/company.model';
import Notification from '../models/notification.model';

export const approveCompanyRole = async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;

    const user = await User.findById(userId);
    if (!user || user.deletedAt) {
      return res.status(404).json({ message: 'User not found' });
    }

    user.role = 'company';
    await user.save();

    // Simulate success notification
    console.log(`✅ Admin approved company role for ${user.email}`);

    res.json({ message: 'User role updated to company' });
  } catch {
    res.status(500).json({ message: 'Failed to approve company role' });
  }
};

export const updateUserRole = async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const { role } = req.body;

    // Validate role
    const validRoles = ['user', 'admin', 'company', 'agent', 'furniture_vendor', 'marketing'];
    if (!validRoles.includes(role)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid role. Must be one of: user, admin, company, agent, furniture_vendor, marketing' 
      });
    }

    const user = await User.findById(userId);
    if (!user || user.deletedAt) {
      return res.status(404).json({ 
        success: false, 
        message: 'User not found' 
      });
    }

    // Store the old role for logging
    const oldRole = user.role;
    
    // Update the role
    user.role = role;
    
    // If user is already verified, keep them verified (no need to re-verify email)
    // Only set isVerified to true if they weren't verified before
    if (!user.isVerified) {
      user.isVerified = true;
      // Clear any pending OTP
      user.otp = null;
      user.otpExpiry = null;
    }
    
    await user.save();

    console.log(`✅ Admin updated user ${user.email} role from ${oldRole} to ${role}`);
    console.log(`   User verification status: ${user.isVerified ? 'Verified' : 'Not verified'}`);

    res.json({ 
      success: true, 
      message: `User role updated to ${role}`,
      user: {
        id: user._id,
        email: user.email,
        role: user.role,
        isVerified: user.isVerified
      }
    });
  } catch (error) {
    console.error('❌ Admin update user role error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to update user role' 
    });
  }
};

export const permanentlyDeleteUser = async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ 
        success: false, 
        message: 'User not found' 
      });
    }

    // Prevent admin from deleting themselves
    const adminId = (req as any).user?.id;
    if (adminId === userId) {
      return res.status(400).json({ 
        success: false, 
        message: 'You cannot delete your own account' 
      });
    }

    // Store user info for logging before deletion
    const userEmail = user.email;
    const userRole = user.role;

    // Permanently delete the user
    await User.findByIdAndDelete(userId);

    console.log(`🗑️ Admin permanently deleted user: ${userEmail} (${userRole})`);

    res.json({ 
      success: true, 
      message: `User ${userEmail} has been permanently deleted` 
    });
  } catch (error) {
    console.error('❌ Admin permanent delete user error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to permanently delete user' 
    });
  }
};