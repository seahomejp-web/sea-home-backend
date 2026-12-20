import mongoose, { Schema, Document } from 'mongoose';

export interface IApartmentApplication extends Document {
  user: mongoose.Types.ObjectId;
  apartment: mongoose.Types.ObjectId;
  applicationId?: string;
  trackingId?: string;
  orderId?: string;
  unitNumber?: string;
  unitRent?: number;
  unitLayout?: string;
  unitFloor?: string;
  unitSize?: number;
  country?: string;
  visaCategory?: string;
  statusDetails?: any;
  status: 'pending' | 'under_review' | 'approved' | 'rejected' | 'withdrawn';
  personalInfo: any;
  employmentInfo: any;
  emergencyContactJapan: any;
  emergencyContactHomeCountry: any;
  documents: any;
  reviewNotes?: string;
  reviewedAt?: Date;
  reviewedBy?: mongoose.Types.ObjectId;
  // Application tracking stages
  trackingStage?: 'application_taken' | 'management_company_examination' | 'management_company_pass' | 'guarantee_company_examination' | 'guarantee_company_pass' | 'moving_date_set' | 'contract_started' | 'completed';
  managementCompanyStatus?: 'pending' | 'under_examination' | 'passed' | 'rejected';
  managementCompanyExaminedAt?: Date;
  managementCompanyPassedAt?: Date;
  guaranteeCompanyStatus?: 'pending' | 'under_examination' | 'passed' | 'rejected';
  guaranteeCompanyExaminedAt?: Date;
  guaranteeCompanyPassedAt?: Date;
  movingDate?: Date;
  contractStartDate?: Date;
  // Utility companies
  utilityCompanies?: {
    gas?: {
      companyName: string;
      contactPhone: string;
      accountNumber?: string;
      connectedDate?: Date;
    };
    water?: {
      companyName: string;
      contactPhone: string;
      accountNumber?: string;
      connectedDate?: Date;
    };
    electricity?: {
      companyName: string;
      contactPhone: string;
      accountNumber?: string;
      connectedDate?: Date;
    };
  };
  // Agreement documents
  agreementDocuments?: {
    contract?: string; // URL or file path
    gasAgreement?: string;
    waterAgreement?: string;
    electricityAgreement?: string;
    otherDocuments?: string[];
  };
  // Contract cancellation
  contractCancelled?: boolean;
  cancellationDate?: Date;
  cancellationReason?: string;
  cancellationDetails?: string;
  submittedBy?: { userId?: string; name: string; email?: string; role: string };
  lastUpdatedBy?: { userId?: string; name: string; email?: string; role: string };
  createdAt: Date;
  updatedAt: Date;
}

const ApartmentApplicationSchema = new Schema<IApartmentApplication>({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  apartment: { type: Schema.Types.ObjectId, ref: 'Apartment', required: true },
  applicationId: { type: String, trim: true, index: true },
  trackingId: { type: String, trim: true, index: true },
  orderId: { type: String, trim: true, index: true },
  unitNumber: { type: String, trim: true },
  unitRent: { type: Number },
  unitLayout: { type: String, trim: true },
  unitFloor: { type: String, trim: true },
  unitSize: { type: Number },
  country: { type: String, trim: true },
  visaCategory: { type: String, trim: true },
  statusDetails: { type: Schema.Types.Mixed, default: {} },
  status: { type: String, enum: ['pending', 'under_review', 'approved', 'rejected', 'withdrawn'], default: 'pending' },
  personalInfo: { type: Schema.Types.Mixed, default: {} },
  employmentInfo: { type: Schema.Types.Mixed, default: {} },
  emergencyContactJapan: { type: Schema.Types.Mixed, default: {} },
  emergencyContactHomeCountry: { type: Schema.Types.Mixed, default: {} },
  documents: { type: Schema.Types.Mixed, default: {} },
  reviewNotes: { type: String },
  reviewedAt: { type: Date },
  reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  // Application tracking stages
  trackingStage: { 
    type: String, 
    enum: ['application_taken', 'management_company_examination', 'management_company_pass', 'guarantee_company_examination', 'guarantee_company_pass', 'moving_date_set', 'contract_started', 'completed'],
    default: 'application_taken'
  },
  managementCompanyStatus: { type: String, enum: ['pending', 'under_examination', 'passed', 'rejected'], default: 'pending' },
  managementCompanyExaminedAt: { type: Date },
  managementCompanyPassedAt: { type: Date },
  guaranteeCompanyStatus: { type: String, enum: ['pending', 'under_examination', 'passed', 'rejected'], default: 'pending' },
  guaranteeCompanyExaminedAt: { type: Date },
  guaranteeCompanyPassedAt: { type: Date },
  movingDate: { type: Date },
  contractStartDate: { type: Date },
  // Utility companies
  utilityCompanies: {
    gas: {
      companyName: { type: String },
      contactPhone: { type: String },
      accountNumber: { type: String },
      connectedDate: { type: Date }
    },
    water: {
      companyName: { type: String },
      contactPhone: { type: String },
      accountNumber: { type: String },
      connectedDate: { type: Date }
    },
    electricity: {
      companyName: { type: String },
      contactPhone: { type: String },
      accountNumber: { type: String },
      connectedDate: { type: Date }
    }
  },
  // Agreement documents
  agreementDocuments: {
    contract: { type: String },
    gasAgreement: { type: String },
    waterAgreement: { type: String },
    electricityAgreement: { type: String },
    otherDocuments: [{ type: String }]
  },
  // Contract cancellation
  contractCancelled: { type: Boolean, default: false },
  cancellationDate: { type: Date },
  cancellationReason: { type: String },
  cancellationDetails: { type: String },
  // Company / Sub-Agent attribution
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
}, { timestamps: true });

ApartmentApplicationSchema.index({ user: 1, createdAt: -1 });
ApartmentApplicationSchema.index({ apartment: 1, createdAt: -1 });

export default mongoose.model<IApartmentApplication>('ApartmentApplication', ApartmentApplicationSchema);
