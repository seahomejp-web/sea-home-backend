import mongoose, { Schema, Document } from 'mongoose';

export interface IHomepagePropertyRequest extends Document {
  customerId?: string;
  customerUserId?: string; // Customer User ID (for agent-submitted requests)
  customerName: string;
  customerEmail: string;
  requestDate: Date;
  status: 'pending' | 'assigned' | 'in_progress' | 'completed' | 'cancelled';
  
  // Form fields from homepage
  rentBudget: string;
  initialCost: string;
  residents?: string;
  moveInDate: string;
  layout?: string;
  japaneseLevel?: string;
  visaType?: string;
  country?: string;
  prefecture?: string;
  city?: string;
  stationName?: string;
  schoolLocation?: string;
  schoolName?: string;
  workplaceLocation?: string;
  workplaceName?: string;
  numberOfPersons?: string;
  relation?: string;
  hasJapaneseEmergencyContact?: string;
  customerSnsLink?: string;
  customerSnsGroupLink?: string;
  hasChildrenUnder10?: string;
  additionalNotes?: string;
  countryCode?: string;
  phoneNumber?: string;
  whatsappAvailable?: boolean;
  ignoredBy?: string[];
  acceptedBy?: Array<{
    companyId: string;
    companyName: string;
    companyEmail?: string;
    acceptedAt: Date;
  }>;
  
  // Admin fields
  assignedAgent?: mongoose.Types.ObjectId;
  assignedCompany?: mongoose.Types.ObjectId;
  createdByAgent?: mongoose.Types.ObjectId; // Agent who created this request (for agent-submitted requests)
  createdBy?: string; // Alternative field for agent ID
  createdByEmail?: string; // Agent email who created this request
  priority: 'low' | 'medium' | 'high' | 'urgent';
  notes?: string;
  source: 'homepage' | 'phone' | 'email' | 'chat' | 'referral';
  tags?: string[];
  targetCompanyIds?: string[];
  submittedBy?: { userId?: string; name: string; email?: string; role: string };
  lastUpdatedBy?: { userId?: string; name: string; email?: string; role: string };
  
  createdAt: Date;
  updatedAt: Date;
}

const HomepagePropertyRequestSchema = new Schema<IHomepagePropertyRequest>({
  customerId: {
    type: String,
    trim: true
  },
  customerUserId: {
    type: String,
    trim: true
  },
  customerName: {
    type: String,
    required: true,
    trim: true
  },
  customerEmail: {
    type: String,
    required: true,
    trim: true,
    lowercase: true
  },
  requestDate: {
    type: Date,
    required: true,
    default: Date.now
  },
  status: {
    type: String,
    enum: ['pending', 'assigned', 'in_progress', 'completed', 'cancelled'],
    default: 'pending'
  },
  
  // Form fields from homepage
  rentBudget: {
    type: String,
    required: true,
    trim: true
  },
  initialCost: {
    type: String,
    required: true,
    trim: true
  },
  residents: {
    type: String,
    required: false,
    trim: true
  },
  moveInDate: {
    type: String,
    required: true,
    trim: true
  },
  layout: {
    type: String,
    required: false,
    trim: true
  },
  japaneseLevel: {
    type: String,
    required: false,
    trim: true
  },
  visaType: {
    type: String,
    required: false,
    trim: true
  },
  country: {
    type: String,
    required: false,
    trim: true
  },
  prefecture: {
    type: String,
    required: false,
    trim: true
  },
  city: {
    type: String,
    required: false,
    trim: true
  },
  stationName: {
    type: String,
    trim: true
  },
  schoolLocation: {
    type: String,
    trim: true
  },
  schoolName: {
    type: String,
    trim: true
  },
  workplaceLocation: {
    type: String,
    trim: true
  },
  workplaceName: {
    type: String,
    trim: true
  },
  numberOfPersons: {
    type: String,
    trim: true
  },
  relation: {
    type: String,
    trim: true
  },
  hasJapaneseEmergencyContact: {
    type: String,
    trim: true
  },
  customerSnsLink: {
    type: String,
    trim: true
  },
  customerSnsGroupLink: {
    type: String,
    trim: true
  },
  hasChildrenUnder10: {
    type: String,
    required: false,
    trim: true
  },
  additionalNotes: {
    type: String,
    trim: true
  },
  countryCode: {
    type: String,
    trim: true
  },
  phoneNumber: {
    type: String,
    trim: true
  },
  whatsappAvailable: {
    type: Boolean,
    default: false
  },
  ignoredBy: {
    type: [String],
    default: []
  },
  acceptedBy: {
    type: [
      {
        companyId: { type: String, required: true },
        companyName: { type: String, required: true },
        companyEmail: { type: String },
        acceptedAt: { type: Date, default: Date.now },
      },
    ],
    default: [],
  },
  
  // Admin fields
  assignedAgent: {
    type: Schema.Types.ObjectId,
    ref: 'User'
  },
  assignedCompany: {
    type: Schema.Types.ObjectId,
    ref: 'Company'
  },
  createdByAgent: {
    type: Schema.Types.ObjectId,
    ref: 'User'
  },
  createdBy: {
    type: String,
    trim: true
  },
  createdByEmail: {
    type: String,
    trim: true,
    lowercase: true
  },
  targetCompanyIds: {
    type: [String],
    default: [],
    index: true,
  },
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
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    default: 'medium'
  },
  notes: String,
  source: {
    type: String,
    enum: ['homepage', 'phone', 'email', 'chat', 'referral'],
    default: 'homepage'
  },
  tags: [String]
}, {
  timestamps: true
});

// Indexes for better query performance
HomepagePropertyRequestSchema.index({ status: 1, createdAt: -1 });
HomepagePropertyRequestSchema.index({ assignedAgent: 1, status: 1 });
HomepagePropertyRequestSchema.index({ customerEmail: 1 });
HomepagePropertyRequestSchema.index({ customerUserId: 1 }); // Index for agent-submitted requests
HomepagePropertyRequestSchema.index({ city: 1, status: 1 });
HomepagePropertyRequestSchema.index({ source: 1, createdAt: -1 });

export default mongoose.model<IHomepagePropertyRequest>('HomepagePropertyRequest', HomepagePropertyRequestSchema);

