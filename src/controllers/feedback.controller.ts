import { Request, Response } from 'express';
import Feedback, { FeedbackCategory } from '../models/feedback.model';

const feedbackCategories: FeedbackCategory[] = [
  'general',
  'bug_report',
  'feature_request',
  'complaint',
  'compliment',
  'suggestion',
];

export const createFeedback = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }

    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const category = req.body?.category ?? 'general';
    const rawRating = req.body?.rating;
    const rating =
      rawRating === undefined || rawRating === null || rawRating === ''
        ? undefined
        : Number(rawRating);

    if (!subject || !message) {
      return res.status(400).json({
        success: false,
        message: 'Subject and message are required',
      });
    }
    if (!feedbackCategories.includes(category)) {
      return res.status(400).json({ success: false, message: 'Invalid feedback category' });
    }
    if (rating !== undefined && (!Number.isFinite(rating) || rating < 0 || rating > 5)) {
      return res.status(400).json({ success: false, message: 'Rating must be between 0 and 5' });
    }

    const feedback = await Feedback.create({
      user: userId,
      subject,
      message,
      category,
      ...(rating === undefined ? {} : { rating }),
    });

    return res.status(201).json({
      success: true,
      data: feedback,
      message: 'Feedback submitted',
    });
  } catch (error) {
    console.error('Unable to create feedback:', error);
    return res.status(500).json({
      success: false,
      message: 'Unable to submit feedback',
    });
  }
};

export const getMyFeedback = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }

    const feedback = await Feedback.find({ user: userId }).sort({ createdAt: -1 });
    return res.json({ success: true, data: feedback });
  } catch (error) {
    console.error('Unable to load feedback:', error);
    return res.status(500).json({
      success: false,
      message: 'Unable to load feedback',
    });
  }
};
