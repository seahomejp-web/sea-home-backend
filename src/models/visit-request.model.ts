import mongoose, { Schema, Document } from 'mongoose';

export interface IVisitRequest extends Document {
  apartmentId: mongoose.Types.ObjectId;
  apartmentTitle: string;
  apartmentLocation: string;
  unitNumber?: string;
  userId: mongoose.Types.ObjectId;
  userName: string;
  userEmail: string;
  userPhone: string;
  country?: string;
  preferredDate: Date;
  preferredTime: string;
  additionalNotes?: string;
  status: 'pending' | 'confirmed' | 'cancelled' | 'completed';
  companyId?: mongoose.Types.ObjectId;
  companyName?: string;
  submittedBy?: { userId?: string; name: string; email?: string; role: string };
  lastUpdatedBy?: { userId?: string; name: string; email?: string; role: string };
  deletedAt?: Date;
}

const VisitRequestSchema = new Schema<IVisitRequest>({
  apartmentId: { type: Schema.Types.ObjectId, ref: 'Apartment', required: true },
  apartmentTitle: { type: String, required: true },
  apartmentLocation: { type: String, required: true },
  unitNumber: { type: String, trim: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  userName: { type: String, required: true },
  userEmail: { type: String, required: true },
  userPhone: { type: String, required: true },
  country: { type: String, trim: true },
  preferredDate: { type: Date, required: true },
  preferredTime: { type: String, required: true },
  additionalNotes: { type: String },
  status: { 
    type: String, 
    enum: ['pending', 'confirmed', 'cancelled', 'completed'], 
    default: 'pending' 
  },
  companyId: { type: Schema.Types.ObjectId, ref: 'User' },
  companyName: { type: String },
  submittedBy: {
    userId: { type: String },
    name: { type: String },
    email: { type: String },
    role: { type: String },
  },
  lastUpdatedBy: {
    userId: { type: String },
    name: { type: String },
    email: { type: String },
    role: { type: String },
  },
  deletedAt: { type: Date, default: null },
}, { timestamps: true });

// Index for better query performance
VisitRequestSchema.index({ userId: 1, status: 1 });
VisitRequestSchema.index({ apartmentId: 1, status: 1 });
VisitRequestSchema.index({ companyId: 1, status: 1 });
VisitRequestSchema.index({ status: 1, createdAt: -1 });

export default mongoose.model<IVisitRequest>('VisitRequest', VisitRequestSchema);


