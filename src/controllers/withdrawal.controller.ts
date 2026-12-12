import mongoose from 'mongoose';
import { Request, Response } from 'express';
import WithdrawalRequest, {
  WithdrawalMethod,
  WithdrawalStatus,
} from '../models/withdrawal-request.model';

const withdrawalMethods: WithdrawalMethod[] = ['bank', 'paypal', 'stripe', 'crypto'];

const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  error.code === 11000;

const isAdmin = (req: Request): boolean => req.user?.role === 'admin';

export const createWithdrawalRequest = async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ success: false, message: 'Authentication required' });
  }

  const amount = Number(req.body?.amount);
  const method = req.body?.method;
  const accountDetails =
    typeof req.body?.accountDetails === 'string' ? req.body.accountDetails.trim() : '';

  if (!Number.isFinite(amount) || amount < 5000) {
    return res.status(400).json({
      success: false,
      message: 'The minimum withdrawal amount is ¥5,000',
    });
  }
  if (!withdrawalMethods.includes(method)) {
    return res.status(400).json({ success: false, message: 'Invalid withdrawal method' });
  }
  if (!accountDetails) {
    return res.status(400).json({ success: false, message: 'Account details are required' });
  }

  try {
    const request = await WithdrawalRequest.create({
      user: userId,
      activeOwner: userId,
      amount,
      method,
      accountDetails,
    });

    return res.status(201).json({
      success: true,
      data: request,
      message: 'Withdrawal request submitted for admin review',
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return res.status(400).json({
        success: false,
        message: 'You already have a pending or approved withdrawal request',
      });
    }

    console.error('Unable to create withdrawal request');
    return res.status(500).json({
      success: false,
      message: 'Unable to submit withdrawal request',
    });
  }
};

export const getMyWithdrawalRequests = async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ success: false, message: 'Authentication required' });
  }

  try {
    const requests = await WithdrawalRequest.find({ user: userId }).sort({ createdAt: -1 });
    return res.json({ success: true, data: requests });
  } catch (error) {
    console.error('Unable to load withdrawal requests');
    return res.status(500).json({
      success: false,
      message: 'Unable to load withdrawal requests',
    });
  }
};

export const getAdminWithdrawalRequests = async (req: Request, res: Response) => {
  if (!isAdmin(req)) {
    return res.status(403).json({ success: false, message: 'Admin access only' });
  }

  try {
    const requests = await WithdrawalRequest.find()
      .populate('user', 'name email')
      .sort({ createdAt: -1 });
    return res.json({ success: true, data: requests });
  } catch (error) {
    console.error('Unable to load admin withdrawal requests');
    return res.status(500).json({
      success: false,
      message: 'Unable to load withdrawal requests',
    });
  }
};

export const reviewWithdrawalRequest = async (req: Request, res: Response) => {
  if (!isAdmin(req)) {
    return res.status(403).json({ success: false, message: 'Admin access only' });
  }

  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ success: false, message: 'Invalid withdrawal request ID' });
  }

  const targetStatus = req.body?.status as WithdrawalStatus;
  const expectedStatus =
    targetStatus === 'approved' || targetStatus === 'rejected'
      ? 'pending'
      : targetStatus === 'completed'
        ? 'approved'
        : undefined;
  if (!expectedStatus) {
    return res.status(400).json({ success: false, message: 'Invalid withdrawal status' });
  }

  try {
    const existingRequest = await WithdrawalRequest.findById(id);
    if (!existingRequest) {
      return res.status(404).json({ success: false, message: 'Withdrawal request not found' });
    }
    if (existingRequest.status !== expectedStatus) {
      return res.status(400).json({
        success: false,
        message: `Cannot change withdrawal from ${existingRequest.status} to ${targetStatus}`,
      });
    }

    const update =
      targetStatus === 'rejected' || targetStatus === 'completed'
        ? { $set: { status: targetStatus }, $unset: { activeOwner: 1 } }
        : { $set: { status: targetStatus } };
    const request = await WithdrawalRequest.findOneAndUpdate(
      { _id: id, status: expectedStatus },
      update,
      { new: true, runValidators: true }
    );

    if (!request) {
      return res.status(409).json({
        success: false,
        message: 'Withdrawal request changed while being reviewed. Reload and try again.',
      });
    }

    return res.json({
      success: true,
      data: request,
      message: 'Withdrawal request status updated',
    });
  } catch (error) {
    console.error('Unable to review withdrawal request');
    return res.status(500).json({
      success: false,
      message: 'Unable to review withdrawal request',
    });
  }
};
