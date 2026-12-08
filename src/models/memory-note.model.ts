import mongoose, { Schema, Document } from 'mongoose';

export interface IMemoryNote extends Document {
  agentId: mongoose.Types.ObjectId;
  title: string;
  content: string;
  date: Date;
  time?: string; // Time in HH:mm format
  tags?: string[];
  createdAt: Date;
  updatedAt: Date;
}

const MemoryNoteSchema = new Schema<IMemoryNote>({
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
  content: {
    type: String,
    required: true
  },
  date: {
    type: Date,
    required: true,
    index: true
  },
  time: {
    type: String,
    trim: true
  },
  tags: [{
    type: String,
    trim: true
  }]
}, {
  timestamps: true
});

// Indexes for better query performance
MemoryNoteSchema.index({ agentId: 1, date: -1 });
MemoryNoteSchema.index({ agentId: 1, createdAt: -1 });

const MemoryNote = mongoose.model<IMemoryNote>('MemoryNote', MemoryNoteSchema);

export default MemoryNote;

