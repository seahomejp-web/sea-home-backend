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
  residents: string;
  moveInDate: string;
  layout?: string;
  japaneseLevel?: string;
  visaType?: string;
  city?: string;
  stationName?: string;
  numberOfPersons?: string;
  hasChildrenUnder10?: string;
  additionalNotes?: string;
  countryCode?: string;
  phoneNumber?: string;
  whatsappAvailable?: boolean;
  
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
    required: true,
    enum: ['alone', 'family', 'friends', 'couple']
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
    enum: ['none', 'basic', 'conversational', 'fluent', 'native']
  },
  visaType: {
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
  numberOfPersons: {
    type: String,
    enum: ['2', '3', '4', '5', '6+']
  },
  hasChildrenUnder10: {
    type: String,
    enum: ['yes', 'no']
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

