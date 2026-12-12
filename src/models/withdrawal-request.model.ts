import mongoose, { Document, Schema } from 'mongoose';

export type WithdrawalMethod = 'bank' | 'paypal' | 'stripe' | 'crypto';
export type WithdrawalStatus = 'pending' | 'approved' | 'rejected' | 'completed';

export interface IWithdrawalRequest extends Document {
  user: mongoose.Types.ObjectId;
  activeOwner?: mongoose.Types.ObjectId;
  amount: number;
  method: WithdrawalMethod;
  accountDetails: string;
  status: WithdrawalStatus;
}

const WithdrawalRequestSchema = new Schema<IWithdrawalRequest>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    activeOwner: { type: Schema.Types.ObjectId, ref: 'User', select: false },
    amount: { type: Number, required: true, min: 5000 },
    method: { type: String, enum: ['bank', 'paypal', 'stripe', 'crypto'], required: true },
    accountDetails: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'completed'],
      default: 'pending',
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_document, response) => {
        delete response.activeOwner;
        return response;
      },
    },
  }
);

WithdrawalRequestSchema.index({ activeOwner: 1 }, { unique: true, sparse: true });

export default mongoose.model<IWithdrawalRequest>(
  'WithdrawalRequest',
  WithdrawalRequestSchema
);
