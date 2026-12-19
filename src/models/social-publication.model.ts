import mongoose, { Schema, Document } from 'mongoose';

export type SocialPlatform = 'facebook';
export type PublicationMode = 'live' | 'preview';
export type PublicationStatus =
  | 'pending'
  | 'processing'
  | 'published'
  | 'preview'
  | 'skipped'
  | 'failed'
  | 'unknown';

export interface ISocialPublication extends Document {
  propertyId: mongoose.Types.ObjectId;
  platform: SocialPlatform;
  mode: PublicationMode;
  eventId: string;
  publicationStatus: PublicationStatus;
  facebookPostId?: string;
  facebookPhotoIds: string[];
  publishedAt?: Date;
  retryCount: number;
  lastError?: string;
  createdAt: Date;
  updatedAt: Date;
}

const SocialPublicationSchema = new Schema<ISocialPublication>(
  {
    propertyId: {
      type: Schema.Types.ObjectId,
      ref: 'Apartment',
      required: true,
      index: true,
    },
    platform: {
      type: String,
      enum: ['facebook'],
      default: 'facebook',
      required: true,
    },
    mode: {
      type: String,
      enum: ['live', 'preview'],
      default: 'live',
      required: true,
    },
    eventId: {
      type: String,
      required: true,
      trim: true,
    },
    publicationStatus: {
      type: String,
      enum: ['pending', 'processing', 'published', 'preview', 'skipped', 'failed', 'unknown'],
      default: 'pending',
      required: true,
      index: true,
    },
    facebookPostId: {
      type: String,
      trim: true,
    },
    facebookPhotoIds: {
      type: [String],
      default: [],
    },
    publishedAt: {
      type: Date,
    },
    retryCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastError: {
      type: String,
      trim: true,
    },
  },
  { timestamps: true }
);

// Unique per (propertyId, platform, mode):
// - Guarantees at most ONE live Facebook publication record per property.
// - Keeps dry-run preview records separate so previews never block live publishing.
SocialPublicationSchema.index(
  { propertyId: 1, platform: 1, mode: 1 },
  { unique: true }
);

export default mongoose.model<ISocialPublication>('SocialPublication', SocialPublicationSchema);
