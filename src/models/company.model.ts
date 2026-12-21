import mongoose, { Schema, Document } from 'mongoose';

export interface ICompany extends Document {
  name: string;
  description?: string;
  phone?: string;
  address?: string;
  website?: string;
  logo?: string;
  user: mongoose.Types.ObjectId;
  status: 'pending' | 'approved' | 'rejected';
  // Additional company application fields
  businessType?: string;
  contactPerson?: string;
  email?: string;
  country?: string;
  prefecture?: string;
  city?: string;
  yearsInBusiness?: number;
  numberOfProperties?: string;
  licenseNumber?: string;
  motivation?: string;
  additionalInfo?: string;
  serviceAreas?: string[];
  supportedLanguages?: string[];
  // Company email addresses with company domain
  companyEmails?: Array<{
    email: string;
    localPart: string;
    createdAt: Date;
  }>;
}

const CompanySchema = new Schema<ICompany>({
  name: { type: String, required: true },
  description: String,
  phone: String,
  address: String,
  website: String,
  logo: String,
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  // Additional company application fields
  businessType: String,
  contactPerson: String,
  email: String,
  country: String,
  prefecture: String,
  city: String,
  yearsInBusiness: Number,
  numberOfProperties: String,
  licenseNumber: String,
  motivation: String,
  additionalInfo: String,
  serviceAreas: [String],
  supportedLanguages: [String],
  // Company email addresses with company domain
  companyEmails: [{
    email: String,
    localPart: String,
    createdAt: { type: Date, default: Date.now }
  }],
}, { timestamps: true });

export default mongoose.model<ICompany>('Company', CompanySchema);