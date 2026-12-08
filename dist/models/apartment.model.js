"use strict";
// import mongoose, { Schema, Document } from 'mongoose';
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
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
const mongoose_1 = __importStar(require("mongoose"));
const ApartmentSchema = new mongoose_1.Schema({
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
    location: { type: String, required: true },
    googleMapsUrl: { type: String },
    nearbyStations: [{
            name: { type: String, required: true },
            line: { type: String },
            distanceKm: { type: Number, required: true },
            walkingMinutes: { type: Number, required: true },
        }],
    amenities: { type: [String], default: [] },
    visaType: { type: String },
    isFeatured: { type: Boolean, default: false },
    latitude: Number,
    longitude: Number,
    images: { type: [String], default: [] },
    contactEmail: { type: String },
    contactPhone: { type: String },
    agentName: { type: String },
    roomNumbers: { type: [String], default: [] },
    additionalDetails: { type: String },
    company: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['active', 'rejected', 'applied', 'sold'], default: 'active' },
    deletedAt: { type: Date, default: null },
}, { timestamps: true });
exports.default = mongoose_1.default.model('Apartment', ApartmentSchema);
