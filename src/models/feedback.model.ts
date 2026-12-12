import mongoose, { Document, Schema } from 'mongoose';

export type FeedbackCategory =
  | 'general'
  | 'bug_report'
  | 'feature_request'
  | 'complaint'
  | 'compliment'
  | 'suggestion';

export interface IFeedback extends Document {
  user: mongoose.Types.ObjectId;
  subject: string;
  message: string;
  category: FeedbackCategory;
  rating?: number;
  status: 'pending' | 'reviewed' | 'resolved';
}

const FeedbackSchema = new Schema<IFeedback>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    subject: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['general', 'bug_report', 'feature_request', 'complaint', 'compliment', 'suggestion'],
      default: 'general',
      required: true,
    },
    rating: { type: Number, min: 0, max: 5 },
    status: {
      type: String,
      enum: ['pending', 'reviewed', 'resolved'],
      default: 'pending',
      required: true,
    },
  },
  { timestamps: true }
);

export default mongoose.model<IFeedback>('Feedback', FeedbackSchema);
