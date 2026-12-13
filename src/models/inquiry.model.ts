import mongoose, { Schema, Document } from 'mongoose';

export interface IInquiry extends Document {
  user: mongoose.Types.ObjectId;
  apartment: mongoose.Types.ObjectId;
  message: string;
  reply?: string;
  repliedAt?: Date;
  status: 'pending' | 'replied' | 'closed';
  deletedAt: Date;
}

const InquirySchema = new Schema<IInquiry>({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  apartment: { type: Schema.Types.ObjectId, ref: 'Apartment', required: true },
  message: { type: String, required: true },
  reply: { type: String },
  repliedAt: { type: Date },
  status: { type: String, enum: ['pending', 'replied', 'closed'], default: 'pending' },
  deletedAt: { type: Date, default: null } 
}, { timestamps: true });

export default mongoose.model<IInquiry>('Inquiry', InquirySchema);