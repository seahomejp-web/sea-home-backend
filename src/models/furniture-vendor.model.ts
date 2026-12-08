import mongoose, { Schema, Document } from 'mongoose';

export interface IFurnitureVendor extends Document {
  name: string;
  email: string;
  password: string;
  phone?: string;
  companyName: string;
  businessLicense: string;
  address: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  };
  description?: string;
  specialties: string[];
  website?: string;
  socialMedia?: {
    facebook?: string;
    twitter?: string;
    instagram?: string;
    linkedin?: string;
  };
  rating: number;
  reviewCount: number;
  isVerified: boolean;
  isActive: boolean;
  profileImage?: string;
  businessImages?: string[];
  createdAt: Date;
  updatedAt: Date;
}

const FurnitureVendorSchema = new Schema<IFurnitureVendor>(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true
    },
    password: {
      type: String,
      required: true
    },
    phone: {
      type: String,
      trim: true
    },
    companyName: {
      type: String,
      required: true,
      trim: true
    },
    businessLicense: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    address: {
      street: {
        type: String,
        required: true,
        trim: true
      },
      city: {
        type: String,
        required: true,
        trim: true
      },
      state: {
        type: String,
        required: true,
        trim: true
      },
      zipCode: {
        type: String,
        required: true,
        trim: true
      },
      country: {
        type: String,
        required: true,
        trim: true
      }
    },
    description: {
      type: String,
      trim: true
    },
    specialties: [
      {
        type: String,
        trim: true
      }
    ],
    website: {
      type: String,
      trim: true
    },
    socialMedia: {
      facebook: String,
      twitter: String,
      instagram: String,
      linkedin: String
    },
    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5
    },
    reviewCount: {
      type: Number,
      default: 0
    },
    isVerified: {
      type: Boolean,
      default: false
    },
    isActive: {
      type: Boolean,
      default: true
    },
    profileImage: {
      type: String
    },
    businessImages: [
      {
        type: String
      }
    ]
  },
  {
    timestamps: true
  }
);

// Keep only non-duplicate indexes
FurnitureVendorSchema.index({ isVerified: 1, isActive: 1 });
FurnitureVendorSchema.index({ rating: -1 });
FurnitureVendorSchema.index({ 'address.city': 1 });

export default mongoose.model<IFurnitureVendor>('FurnitureVendor', FurnitureVendorSchema);