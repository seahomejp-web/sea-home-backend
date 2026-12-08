import mongoose, { Schema, Document } from 'mongoose';

export interface IAgentTask extends Document {
  agentId: mongoose.Types.ObjectId;
  title: string;
  description: string;
  type: 'follow-up' | 'meeting' | 'property-viewing' | 'documentation' | 'other' | 'event' | 'appointment';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'pending' | 'in-progress' | 'completed' | 'overdue';
  dueDate: Date;
  startTime?: string; // For appointments/events with specific times
  endTime?: string; // For appointments/events with specific times
  clientId?: string;
  clientName?: string;
  propertyId?: string;
  propertyTitle?: string;
  propertyAddress?: string;
  assignedTo: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const AgentTaskSchema = new Schema<IAgentTask>({
  agentId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    default: ''
  },
  type: {
    type: String,
    enum: ['follow-up', 'meeting', 'property-viewing', 'documentation', 'other', 'event', 'appointment'],
    required: true,
    default: 'other'
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    required: true,
    default: 'medium'
  },
  status: {
    type: String,
    enum: ['pending', 'in-progress', 'completed', 'overdue'],
    required: true,
    default: 'pending'
  },
  dueDate: {
    type: Date,
    required: true,
    index: true
  },
  startTime: {
    type: String,
    trim: true
  },
  endTime: {
    type: String,
    trim: true
  },
  clientId: {
    type: String,
    trim: true
  },
  clientName: {
    type: String,
    trim: true
  },
  propertyId: {
    type: String,
    trim: true
  },
  propertyTitle: {
    type: String,
    trim: true
  },
  propertyAddress: {
    type: String,
    trim: true
  },
  assignedTo: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, {
  timestamps: true
});

// Indexes for better query performance
AgentTaskSchema.index({ agentId: 1, dueDate: -1 });
AgentTaskSchema.index({ agentId: 1, status: 1 });
AgentTaskSchema.index({ agentId: 1, type: 1 });
AgentTaskSchema.index({ agentId: 1, createdAt: -1 });

const AgentTask = mongoose.model<IAgentTask>('AgentTask', AgentTaskSchema);

export default AgentTask;








