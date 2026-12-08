import mongoose, { Schema, Document } from 'mongoose';

export interface IPayment extends Document {
  userId: mongoose.Types.ObjectId;
  propertyId?: mongoose.Types.ObjectId;
  propertyName?: string;
  
  // Payment Details
  paymentType: 'rent' | 'utilities' | 'maintenance' | 'deposit' | 'initial_cost' | 'other';
  amount: number;
  dueDate: Date;
  status: 'pending' | 'paid' | 'overdue' | 'cancelled';
  paymentMethod?: string;
  transactionId?: string;
  paidDate?: Date;
  
  // Monthly Rent Details (if paymentType is 'rent')
  monthlyRentDetails?: {
    rent: number;
    maintenanceFee?: number;
    utilities?: number;
    totalMonthlyAmount: number;
    month: string; // e.g., "2024-01"
    year: number;
  };
  
  // Initial Cost Details (if paymentType is 'initial_cost')
  initialCostDetails?: {
    deposit: number;
    keyMoney?: number;
    agencyFee?: number;
    guaranteeFee?: number;
    fireInsurance?: number;
    otherFees?: number;
    totalInitialCost: number;
  };
  
  // Additional Details
  description?: string;
  notes?: string;
  sentBy?: mongoose.Types.ObjectId; // Admin who sent this payment detail
  sentAt?: Date;
  
  // Attachments
  invoiceUrl?: string;
  receiptUrl?: string;
  
  createdAt: Date;
  updatedAt: Date;
}

const PaymentSchema = new Schema<IPayment>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  propertyId: { type: Schema.Types.ObjectId, ref: 'Apartment' },
  propertyName: { type: String },
  
  paymentType: {
    type: String,
    enum: ['rent', 'utilities', 'maintenance', 'deposit', 'initial_cost', 'other'],
    required: true
  },
  amount: { type: Number, required: true },
  dueDate: { type: Date, required: true },
  status: {
    type: String,
    enum: ['pending', 'paid', 'overdue', 'cancelled'],
    default: 'pending'
  },
  paymentMethod: { type: String },
  transactionId: { type: String },
  paidDate: { type: Date },
  
  monthlyRentDetails: {
    rent: { type: Number },
    maintenanceFee: { type: Number },
    utilities: { type: Number },
    totalMonthlyAmount: { type: Number },
    month: { type: String },
    year: { type: Number }
  },
  
  initialCostDetails: {
    deposit: { type: Number },
    keyMoney: { type: Number },
    agencyFee: { type: Number },
    guaranteeFee: { type: Number },
    fireInsurance: { type: Number },
    otherFees: { type: Number },
    totalInitialCost: { type: Number }
  },
  
  description: { type: String },
  notes: { type: String },
  sentBy: { type: Schema.Types.ObjectId, ref: 'User' },
  sentAt: { type: Date },
  
  invoiceUrl: { type: String },
  receiptUrl: { type: String }
}, { timestamps: true });

PaymentSchema.index({ userId: 1, createdAt: -1 });
PaymentSchema.index({ userId: 1, status: 1 });
PaymentSchema.index({ dueDate: 1 });

// Transform to include id and type fields for frontend compatibility
PaymentSchema.set('toJSON', {
  transform: function(doc, ret: any) {
    ret.id = ret._id;
    ret.type = ret.paymentType; // Add type as alias for paymentType
    if (ret.__v !== undefined) {
      delete ret.__v;
    }
    return ret;
  }
});

export default mongoose.model<IPayment>('Payment', PaymentSchema);

