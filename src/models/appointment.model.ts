import mongoose, { Schema, Document } from 'mongoose';

export interface IAppointment extends Document {
  user: mongoose.Types.ObjectId;
  apartment: mongoose.Types.ObjectId;
  date: Date;
  time: string;
  status: 'pending' | 'confirmed' | 'cancelled';
  notes?: string;
  deletedAt?: Date;
}

const AppointmentSchema = new Schema<IAppointment>({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  apartment: { type: Schema.Types.ObjectId, ref: 'Apartment', required: true },
  date: { type: Date, required: true },
  time: { type: String, required: true },
  status: { type: String, enum: ['pending', 'confirmed', 'cancelled'], default: 'pending' },
  notes: { type: String },
  deletedAt: { type: Date, default: null },
}, { timestamps: true });

export default mongoose.model<IAppointment>('Appointment', AppointmentSchema);