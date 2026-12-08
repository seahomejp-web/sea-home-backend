import mongoose, { Schema, Document } from 'mongoose';

export interface IUser extends Document {
  name: string;
  email: string;
  password: string;
  role: 'user' | 'company' | 'admin' | 'agent' | 'furniture_vendor' | 'marketing';
  visaType?: string;
  phone?: string;
  avatar?: string;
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
    avatar: { type: String, default: null },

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