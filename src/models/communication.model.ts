import mongoose, { Schema, Document } from 'mongoose';

export interface ICommunication extends Document {
  senderId: mongoose.Types.ObjectId;
  senderType: 'user' | 'admin' | 'company';
  senderName: string;
  senderEmail: string;
  recipientId: mongoose.Types.ObjectId;
  recipientType: 'user' | 'admin' | 'company';
  recipientName: string;
  recipientEmail: string;
  subject: string;
  message: string;
  messageType: 'email' | 'internal_note' | 'system_notification';
  status: 'sent' | 'delivered' | 'read' | 'failed' | 'pending';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  category: 'property_request' | 'team_coordination' | 'company_collaboration' | 'user_support' | 'system_update';
  relatedRequestId?: mongoose.Types.ObjectId;
  relatedPropertyId?: mongoose.Types.ObjectId;
  attachments?: Array<{
    filename: string;
    path: string;
    size: number;
    type: string;
  }>;
  readAt?: Date;
  deliveredAt?: Date;
  sentAt: Date;
  tags?: string[];
  createdAt: Date;
  updatedAt: Date;
}

const CommunicationSchema = new Schema<ICommunication>({
  senderId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  senderType: {
    type: String,
    enum: ['user', 'admin', 'company'],
    required: true
  },
  senderName: {
    type: String,
    required: true,
    trim: true
  },
  senderEmail: {
    type: String,
    required: true,
    trim: true,
    lowercase: true
  },
  recipientId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  recipientType: {
    type: String,
    enum: ['user', 'admin', 'company'],
    required: true
  },
  recipientName: {
    type: String,
    required: true,
    trim: true
  },
  recipientEmail: {
    type: String,
    required: true,
    trim: true,
    lowercase: true
  },
  subject: {
    type: String,
    required: true,
    trim: true
  },
  message: {
    type: String,
    required: true,
    trim: true
  },
  messageType: {
    type: String,
    enum: ['email', 'internal_note', 'system_notification'],
    default: 'email'
  },
  status: {
    type: String,
    enum: ['sent', 'delivered', 'read', 'failed', 'pending'],
    default: 'pending'
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    default: 'medium'
  },
  category: {
    type: String,
    enum: ['property_request', 'team_coordination', 'company_collaboration', 'user_support', 'system_update'],
    required: true
  },
  relatedRequestId: {
    type: Schema.Types.ObjectId,
    ref: 'PropertyRequest'
  },
  relatedPropertyId: {
    type: Schema.Types.ObjectId,
    ref: 'Apartment'
  },
  attachments: [{
    filename: {
      type: String,
      required: true
    },
    path: {
      type: String,
      required: true
    },
    size: {
      type: Number,
      required: true
    },
    type: {
      type: String,
      required: true
    }
  }],
  readAt: {
    type: Date
  },
  deliveredAt: {
    type: Date
  },
  sentAt: {
    type: Date,
    default: Date.now
  },
  tags: [String]
}, {
  timestamps: true
});

// Indexes for better query performance
CommunicationSchema.index({ senderId: 1, createdAt: -1 });
CommunicationSchema.index({ recipientId: 1, status: 1, createdAt: -1 });
CommunicationSchema.index({ status: 1, createdAt: -1 });
CommunicationSchema.index({ category: 1, createdAt: -1 });

export default mongoose.model<ICommunication>('Communication', CommunicationSchema);
