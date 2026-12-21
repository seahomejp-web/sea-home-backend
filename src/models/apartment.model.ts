// import mongoose, { Schema, Document } from 'mongoose';

// interface RentItem {
//   information: string;
//   price: number;
// }

// export interface IApartment extends Document {
//   title: string;
//   description: string;
//   rent: number;
//   deposit: number;
//   keyMoney: number;
//   maintenanceFee: number;
//   size: number;
//   layout: string;
//   furnished: boolean;
//   visaFriendly: boolean;
//   petFriendly: boolean;
//   noGuarantor: boolean;
//   isFeatured: boolean,
//   location: string;
//   latitude?: number;
//   longitude?: number;
//   images: string[];
//   amenities: string[];
//   rentItems: RentItem[];
//   initialCostItems: RentItem[];
//   company: mongoose.Types.ObjectId;
//   status: 'active' | 'rejected';
//   deletedAt?: Date;
// }

// const ApartmentSchema = new Schema<IApartment>({
//   title: { type: String, required: true },
//   description: { type: String, required: true },
//   rent: { type: Number, required: true },
//   deposit: { type: Number, default: 0 },
//   keyMoney: { type: Number, default: 0 },
//   maintenanceFee: { type: Number, default: 0 },
//   size: { type: Number, required: true },
//   layout: { type: String, required: true },
//   furnished: { type: Boolean, default: false },
//   visaFriendly: { type: Boolean, default: false },
//   petFriendly: { type: Boolean, default: false },
//   noGuarantor: { type: Boolean, default: false },
//   isFeatured: { type: Boolean, default: false },
//   location: { type: String, required: true },
//   latitude: Number,
//   longitude: Number,
//   images: { type: [String], default: [] },
//   amenities: { type: [String], default: [] },
//   rentItems: [{
//     information: { type: String, required: true },
//     price: { type: Number, required: true }
//   }],
//   initialCostItems: [{
//     information: { type: String, required: true },
//     price: { type: Number, required: true }
//   }],
//   company: { type: Schema.Types.ObjectId, ref: 'User', required: true },
//   status: { type: String, enum: ['active', 'rejected'], default: 'active' },
//   deletedAt: { type: Date, default: null },
// }, { timestamps: true });

// export default mongoose.model<IApartment>('Apartment', ApartmentSchema);

import mongoose, { Schema, Document } from 'mongoose';

interface CostItem {
  information: string;
  price: number;
}

interface NearbyStation {
  name: string;
  line?: string;
  distanceKm: number;
  walkingMinutes: number;
}

export interface IApartment extends Document {
  title: string;
  type: string;
  description: string;
  rent: number;
  deposit: number;
  keyMoney: number;
  maintenanceFee: number;
  rentItems: CostItem[];
  initialCostItems: CostItem[];
  layout: string;
  bedrooms: number;
  area: number;
  availableFrom: Date;
  availableTo?: Date;
  propertyAddress: string;
  city?: string;
  prefecture?: string;
  propertyOwnerCompany?: string;
  location: string;
  googleMapsUrl?: string;
  listingPurpose?: string;
  countryCode?: string;
  currency?: string;
  billingPeriod?: string;
  areaUnit?: string;
  region?: string;
  postalCode?: string;
  bathrooms?: number;
  maxGuests?: number;
  nearestStation?: string;
  roadAccess?: string;
  nearbyStations: NearbyStation[];
  amenities: string[];
  visaType: string;
  furnished: boolean;
  visaFriendly: boolean;
  petFriendly: boolean;
  noGuarantor: boolean;
  isFeatured: boolean;
  latitude?: number;
  longitude?: number;
  images: string[];
  company: mongoose.Types.ObjectId;
  status: 'active' | 'booking' | 'inactive' | 'draft' | 'rejected' | 'applied' | 'sold';
  draftExpiresAt?: Date | null;
  contactEmail?: string;
  contactPhone?: string;
  agentName?: string;
  roomNumbers?: string[];
  units?: Array<{
    unitNumber: string;
    layout: string;
    rent: number;
    area: number;
    bedrooms: number;
    bathrooms: number;
    floor?: string;
    status: 'active' | 'booking' | 'inactive' | 'sold' | 'rented';
  }>;
  additionalDetails?: string;
  submittedBy?: { userId?: string; name: string; email?: string; role: string };
  lastUpdatedBy?: { userId?: string; name: string; email?: string; role: string };
  facebookPostId?: string;
  facebookPostUrl?: string;
  facebookPublishedAt?: Date;
  facebookPublishedBy?: { userId?: string; name: string; email?: string; role: string };
  deletedAt?: Date;
}

const ApartmentSchema = new Schema<IApartment>({
  title: { type: String, required: true },
  type: { type: String, required: true },
  description: { type: String, required: true },
  rent: { type: Number, required: true },
  deposit: { type: Number, default: 0 },
  keyMoney: { type: Number, default: 0 },
  maintenanceFee: { type: Number, default: 0 },
  rentItems: [{
    information: { type: String, required: true },
    price: { type: Number, required: true }
  }],
  initialCostItems: [{
    information: { type: String, required: true },
    price: { type: Number, required: true }
  }],
  layout: { type: String, required: true },
  bedrooms: { type: Number, required: true },
  area: { type: Number, required: true },
  availableFrom: { type: Date, required: true },
  availableTo: { type: Date },
  propertyAddress: { type: String, required: true },
  city: { type: String },
  prefecture: { type: String },
  propertyOwnerCompany: { type: String },
  location: { type: String, required: true },
  googleMapsUrl: { type: String },
  listingPurpose: { type: String, default: 'rent' },
  countryCode: { type: String, default: 'JP' },
  currency: { type: String, default: 'JPY' },
  billingPeriod: { type: String, default: 'monthly' },
  areaUnit: { type: String, default: 'sqm' },
  region: { type: String },
  postalCode: { type: String },
  bathrooms: { type: Number },
  maxGuests: { type: Number },
  nearestStation: { type: String },
  roadAccess: { type: String },
  nearbyStations: [{
    name: { type: String, required: true },
    line: { type: String },
    distanceKm: { type: Number, required: true },
    walkingMinutes: { type: Number, required: true },
  }],
  amenities: { type: [String], default: [] },
  visaType: { type: String },
  furnished: { type: Boolean, default: false },
  visaFriendly: { type: Boolean, default: false },
  petFriendly: { type: Boolean, default: false },
  noGuarantor: { type: Boolean, default: false },
  isFeatured: { type: Boolean, default: false },
  latitude: Number,
  longitude: Number,
  images: { type: [String], default: [] },
  contactEmail: { type: String },
  contactPhone: { type: String },
  agentName: { type: String },
  roomNumbers: { type: [String], default: [] },
  units: {
    type: [
      {
        unitNumber: { type: String, required: true, trim: true },
        layout: { type: String, default: '', trim: true },
        rent: { type: Number, default: 0 },
        area: { type: Number, default: 0 },
        bedrooms: { type: Number, default: 1 },
        bathrooms: { type: Number, default: 1 },
        floor: { type: String, default: '' },
        status: {
          type: String,
          enum: ['active', 'booking', 'inactive', 'sold', 'rented'],
          default: 'active',
        },
      },
    ],
    default: [],
  },
  additionalDetails: { type: String },
  company: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  submittedBy: {
    userId: { type: String },
    name: { type: String },
    email: { type: String },
    role: { type: String },
  },
  lastUpdatedBy: {
    userId: { type: String },
    name: { type: String },
    email: { type: String },
    role: { type: String },
  },
  facebookPostId: { type: String, default: null },
  facebookPostUrl: { type: String, default: null },
  facebookPublishedAt: { type: Date, default: null },
  facebookPublishedBy: {
    userId: { type: String },
    name: { type: String },
    email: { type: String },
    role: { type: String },
  },
  status: { type: String, enum: ['active', 'booking', 'inactive', 'draft', 'rejected', 'applied', 'sold'], default: 'active' },
  draftExpiresAt: { type: Date, default: null },
  deletedAt: { type: Date, default: null },
}, { timestamps: true });

// Automatically delete draft apartments 48 hours after draftExpiresAt is set
ApartmentSchema.index({ draftExpiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model<IApartment>('Apartment', ApartmentSchema);