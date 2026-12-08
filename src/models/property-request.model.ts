import mongoose, { Schema, Document } from 'mongoose';

export interface IPropertyRequest extends Document {
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  requestType: 'rent' | 'buy' | 'sell' | 'consultation';
  propertyType: 'apartment' | 'house' | 'condo' | 'office' | 'land';
  budget: {
    min: number;
    max: number;
    currency: string;
  };
  location: {
    city: string;
    district?: string;
    preferredAreas?: string[];
  };
  requirements: {
    bedrooms?: number;
    bathrooms?: number;
    size?: {
      min: number;
      max: number;
      unit: 'sqm' | 'sqft';
    };
    furnished?: boolean;
    petFriendly?: boolean;
    visaFriendly?: boolean;
    noGuarantor?: boolean;
    moveInDate?: Date;
    leaseTerm?: number;
  };
  status: 'pending' | 'assigned' | 'in_progress' | 'completed' | 'cancelled';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  assignedAgent?: mongoose.Types.ObjectId;
  assignedCompany?: mongoose.Types.ObjectId;
  notes?: string;
  source: 'website' | 'phone' | 'email' | 'chat' | 'referral';
  tags?: string[];
  createdAt: Date;
  updatedAt: Date;
}

const PropertyRequestSchema = new Schema<IPropertyRequest>({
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
  customerPhone: {
    type: String,
    trim: true
  },
  requestType: {
    type: String,
    enum: ['rent', 'buy', 'sell', 'consultation'],
    required: true
  },
  propertyType: {
    type: String,
    enum: ['apartment', 'house', 'condo', 'office', 'land'],
    required: true
  },
  budget: {
    min: {
      type: Number,
      required: true
    },
    max: {
      type: Number,
      required: true
    },
    currency: {
      type: String,
      default: 'JPY'
    }
  },
  location: {
    city: {
      type: String,
      required: true
    },
    district: String,
    preferredAreas: [String]
  },
  requirements: {
    bedrooms: Number,
    bathrooms: Number,
    size: {
      min: Number,
      max: Number,
      unit: {
        type: String,
        enum: ['sqm', 'sqft'],
        default: 'sqm'
      }
    },
    furnished: Boolean,
    petFriendly: Boolean,
    visaFriendly: Boolean,
    noGuarantor: Boolean,
    moveInDate: Date,
    leaseTerm: Number
  },
  status: {
    type: String,
    enum: ['pending', 'assigned', 'in_progress', 'completed', 'cancelled'],
    default: 'pending'
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    default: 'medium'
  },
  assignedAgent: {
    type: Schema.Types.ObjectId,
    ref: 'User'
  },
  assignedCompany: {
    type: Schema.Types.ObjectId,
    ref: 'Company'
  },
  notes: String,
  source: {
    type: String,
    enum: ['website', 'phone', 'email', 'chat', 'referral'],
    default: 'website'
  },
  tags: [String]
}, {
  timestamps: true
});

// Indexes for better query performance
PropertyRequestSchema.index({ status: 1, createdAt: -1 });
PropertyRequestSchema.index({ assignedAgent: 1, status: 1 });
PropertyRequestSchema.index({ customerEmail: 1 });
PropertyRequestSchema.index({ 'location.city': 1, status: 1 });

export default mongoose.model<IPropertyRequest>('PropertyRequest', PropertyRequestSchema);
