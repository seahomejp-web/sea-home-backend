import mongoose, { Document, Schema } from 'mongoose';

export interface ITokenBlacklist extends Document {
  jti: string;
  userId: mongoose.Types.ObjectId;
  reason: 'logout' | 'password-reset' | 'logout-all' | 'security';
  expiresAt: Date;
}

const TokenBlacklistSchema = new Schema<ITokenBlacklist>(
  {
    jti: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    reason: {
      type: String,
      enum: ['logout', 'password-reset', 'logout-all', 'security'],
      required: true,
    },
    expiresAt: { type: Date, required: true, index: true },
  },
  { timestamps: true }
);

TokenBlacklistSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.models.TokenBlacklist ||
  mongoose.model<ITokenBlacklist>('TokenBlacklist', TokenBlacklistSchema);
