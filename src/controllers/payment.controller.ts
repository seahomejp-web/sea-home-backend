import { Request, Response } from 'express';
import Payment from '../models/payment.model';
import User from '../models/user.model';

interface AuthedRequest extends Request {
  user?: any;
}

// Get all payments for a user
export const getUserPayments = async (req: AuthedRequest, res: Response) => {
  try {
    const userId = req.user?.userId || req.user?.id || req.user?._id;
    
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'User not authenticated'
      });
    }

    const payments = await Payment.find({ userId })
      .sort({ dueDate: -1, createdAt: -1 })
      .populate('sentBy', 'name email')
      .populate('propertyId', 'title location rent');

    res.json({
      success: true,
      data: payments
    });
  } catch (error: any) {
    console.error('Get user payments error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch payments',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Admin: Send payment details to user
export const sendPaymentDetails = async (req: AuthedRequest, res: Response) => {
  try {
    const adminId = req.user?.userId || req.user?.id || req.user?._id;
    const admin = await User.findById(adminId);
    
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Only admins can send payment details'
      });
    }

    const {
      userId,
      propertyId,
      propertyName,
      paymentType,
      amount,
      dueDate,
      description,
      notes,
      monthlyRentDetails,
      initialCostDetails
    } = req.body;

    if (!userId || !paymentType || !amount || !dueDate) {
      return res.status(400).json({
        success: false,
        message: 'userId, paymentType, amount, and dueDate are required'
      });
    }

    // Validate user exists
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Create payment record
    const payment = new Payment({
      userId,
      propertyId,
      propertyName,
      paymentType,
      amount,
      dueDate: new Date(dueDate),
      status: 'pending',
      description,
      notes,
      monthlyRentDetails,
      initialCostDetails,
      sentBy: adminId,
      sentAt: new Date()
    });

    await payment.save();

    // Populate before sending response
    await payment.populate('sentBy', 'name email');
    if (propertyId) {
      await payment.populate('propertyId', 'title location');
    }

    res.json({
      success: true,
      message: 'Payment details sent successfully',
      data: payment
    });
  } catch (error: any) {
    console.error('Send payment details error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send payment details',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Admin: Get all payments (for admin dashboard)
export const getAllPayments = async (req: AuthedRequest, res: Response) => {
  try {
    const adminId = req.user?.userId || req.user?.id || req.user?._id;
    const admin = await User.findById(adminId);
    
    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Only admins can view all payments'
      });
    }

    const { userId, status, paymentType } = req.query;

    const filter: any = {};
    if (userId) filter.userId = userId;
    if (status) filter.status = status;
    if (paymentType) filter.paymentType = paymentType;

    const payments = await Payment.find(filter)
      .sort({ dueDate: -1, createdAt: -1 })
      .populate('userId', 'name email')
      .populate('sentBy', 'name email')
      .populate('propertyId', 'title location rent');

    res.json({
      success: true,
      data: payments
    });
  } catch (error: any) {
    console.error('Get all payments error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch payments',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Update payment status (mark as paid, etc.)
export const updatePaymentStatus = async (req: AuthedRequest, res: Response) => {
  try {
    const userId = req.user?.userId || req.user?.id || req.user?._id;
    const { paymentId } = req.params;
    const { status, paymentMethod, transactionId } = req.body;

    if (!paymentId || !status) {
      return res.status(400).json({
        success: false,
        message: 'paymentId and status are required'
      });
    }

    const payment = await Payment.findById(paymentId);
    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Payment not found'
      });
    }

    // Check if user owns this payment or is admin
    const user = await User.findById(userId);
    const isOwner = payment.userId.toString() === userId;
    const isAdmin = user?.role === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to update this payment'
      });
    }

    payment.status = status;
    if (paymentMethod) payment.paymentMethod = paymentMethod;
    if (transactionId) payment.transactionId = transactionId;
    if (status === 'paid') {
      payment.paidDate = new Date();
    }

    await payment.save();

    res.json({
      success: true,
      message: 'Payment status updated successfully',
      data: payment
    });
  } catch (error: any) {
    console.error('Update payment status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update payment status',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};












