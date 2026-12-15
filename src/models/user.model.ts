import mongoose, { Schema, Document } from 'mongoose';

export interface IUser extends Document {
  name: string;
  email: string;
  password: string;
  role: 'user' | 'company' | 'admin' | 'agent' | 'furniture_vendor' | 'marketing';
  visaType?: string;
  phone?: string;
  address?: string;
  avatar?: string;
  bio?: string;
  position?: string;
  location?: string;
  region?: string;
  specializations?: string[];
  languages?: string[];
  preferredLanguage?: 'en' | 'ja';
  portfolio?: {
    headline?: string;
    bio?: string;
    location?: string;
    yearsExperience?: number;
    propertiesSold?: number;
    successRate?: number;
    specializations?: string[];
    website?: string;
    instagram?: string;
    linkedin?: string;
    youtube?: string;
    whatsapp?: string;
  };
  certifications?: string[];
  stats?: Record<string, number>;
  rating?: number;
  preferences?: {
    notifications?: boolean;
    emailNotifications?: boolean;
    smsNotifications?: boolean;
    language?: string;
  };
  seahomeEmail?: string;
  seahomeId?: string;
  seahomeEmailChanged?: boolean;
  deletedAt?: Date;
  resetToken?: string | null;
  resetTokenExpiry?: Date | null;
  otp?: string | null;
  otpExpiry?: Date | null;
  isVerified?: boolean;
  phoneVerified?: boolean;
  phoneOtp?: string | null;
  phoneOtpExpiry?: Date | null;
  tokenVersion: number;
  createdByAgent?: mongoose.Types.ObjectId | string;
  createdByUser?: string;
  clientStatus?: 'pending' | 'in-progress' | 'done';
  createdAt?: Date;
  updatedAt?: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    password: { type: String, required: true },
    role: {
      type: String,
      enum: ['user', 'company', 'admin', 'agent', 'furniture_vendor', 'marketing'],
      default: 'user',
    },
    visaType: { type: String },
    phone: { type: String },
    address: { type: String, default: '' },
    avatar: { type: String, default: null },
    preferredLanguage: { type: String, enum: ['en', 'ja'], default: 'en' },
    portfolio: {
      headline: { type: String, default: '' },
      bio: { type: String, default: '' },
      location: { type: String, default: '' },
      yearsExperience: { type: Number, default: 5 },
      propertiesSold: { type: Number, default: 100 },
      successRate: { type: Number, default: 98 },
      specializations: { type: [String], default: [] },
      website: { type: String, default: '' },
      instagram: { type: String, default: '' },
      linkedin: { type: String, default: '' },
      youtube: { type: String, default: '' },
      whatsapp: { type: String, default: '' },
    },
    bio: { type: String, default: '' },
    position: { type: String, default: '' },
    location: { type: String, default: '' },
    region: { type: String, default: '' },
    specializations: { type: [String], default: [] },
    languages: { type: [String], default: [] },
    certifications: { type: [String], default: [] },
    stats: { type: Schema.Types.Mixed, default: {} },
    rating: { type: Number, default: 0 },
    preferences: {
      notifications: { type: Boolean, default: true },
      emailNotifications: { type: Boolean, default: true },
      smsNotifications: { type: Boolean, default: false },
      language: { type: String, default: 'en' },
    },

    seahomeEmail: { type: String, trim: true, lowercase: true, default: undefined },
    seahomeId: { type: String, default: null, unique: false },
    seahomeEmailChanged: { type: Boolean, default: false },

    deletedAt: { type: Date, default: null },
    resetToken: { type: String, default: null },
    resetTokenExpiry: { type: Date, default: null },
    otp: { type: String, default: null },
    otpExpiry: { type: Date, default: null },

    isVerified: { type: Boolean, default: false },
    phoneVerified: { type: Boolean, default: false },
    phoneOtp: { type: String, default: null },
    phoneOtpExpiry: { type: Date, default: null },
    tokenVersion: { type: Number, default: 0, min: 0 },

    createdByAgent: { type: Schema.Types.Mixed, ref: 'User', default: null },
    createdByUser: { type: String, default: null },

    clientStatus: {
      type: String,
      enum: ['pending', 'in-progress', 'done'],
      default: 'pending',
    },
  },
  { timestamps: true }
);

export default mongoose.models.User || mongoose.model<IUser>('User', UserSchema);
