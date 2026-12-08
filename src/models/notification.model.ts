import mongoose, { Schema, Document } from 'mongoose';

export interface INotification extends Document {
  userId: mongoose.Types.ObjectId;
  title: string;
  message: string;
  type: 'email' | 'system' | 'property_request' | 'communication' | 'appointment' | 'inquiry';
  category: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'unread' | 'read' | 'archived';
  relatedRequestId?: mongoose.Types.ObjectId;
  relatedCommunicationId?: mongoose.Types.ObjectId;
  relatedPropertyId?: mongoose.Types.ObjectId;
  relatedAppointmentId?: mongoose.Types.ObjectId;
  metadata?: any;
  readAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const NotificationSchema = new Schema<INotification>({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  title: {
    type: String,
    required: true,
    trim: true
  },
  message: {
    type: String,
    required: true,
    trim: true
  },
  type: {
    type: String,
    enum: ['email', 'system', 'property_request', 'communication', 'appointment', 'inquiry'],
    required: true
  },
  category: {
    type: String,
    required: true,
    trim: true
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    default: 'medium'
  },
  status: {
    type: String,
    enum: ['unread', 'read', 'archived'],
    default: 'unread'
  },
  relatedRequestId: {
    type: Schema.Types.ObjectId,
    ref: 'PropertyRequest'
  },
  relatedCommunicationId: {
    type: Schema.Types.ObjectId,
    ref: 'Communication'
  },
  relatedPropertyId: {
    type: Schema.Types.ObjectId,
    ref: 'Apartment'
  },
  relatedAppointmentId: {
    type: Schema.Types.ObjectId,
    ref: 'Appointment'
  },
  metadata: {
    type: Schema.Types.Mixed
  },
  readAt: {
    type: Date
  }
}, {
  timestamps: true
});

// Indexes for better query performance
NotificationSchema.index({ userId: 1, status: 1, createdAt: -1 });
NotificationSchema.index({ userId: 1, type: 1 });
NotificationSchema.index({ status: 1, createdAt: -1 });

export default mongoose.model<INotification>('Notification', NotificationSchema);