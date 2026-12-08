"use strict";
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
const mongoose_1 = __importStar(require("mongoose"));
const FurnitureSchema = new mongoose_1.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    description: {
        type: String,
        required: true
    },
    price: {
        type: Number,
        required: true,
        min: 0
    },
    category: {
        type: String,
        required: true,
        enum: ['sofas', 'tables', 'chairs', 'beds', 'storage', 'lighting', 'decor', 'kitchen', 'bathroom', 'office', 'outdoor']
    },
    subcategory: {
        type: String,
        trim: true
    },
    brand: {
        type: String,
        trim: true
    },
    material: [{
            type: String,
            required: true
        }],
    color: [{
            type: String,
            required: true
        }],
    dimensions: {
        length: {
            type: Number,
            required: false,
            min: 0
        },
        width: {
            type: Number,
            required: false,
            min: 0
        },
        height: {
            type: Number,
            required: false,
            min: 0
        },
        unit: {
            type: String,
            required: false,
            enum: ['cm', 'inch', 'm', 'ft']
        }
    },
    weight: {
        type: Number,
        required: false,
        min: 0
    },
    images: [{
            type: String,
            required: true
        }],
    thumbnail: {
        type: String,
        required: true
    },
    stock: {
        type: Number,
        required: true,
        min: 0,
        default: 0
    },
    sku: {
        type: String,
        required: true,
        unique: true
    },
    tags: [{
            type: String,
            trim: true
        }],
    features: [{
            type: String,
            trim: true
        }],
    assemblyRequired: {
        type: Boolean,
        default: false
    },
    warranty: {
        duration: {
            type: Number,
            required: true,
            min: 0
        },
        terms: {
            type: String,
            required: true
        }
    },
    shipping: {
        weight: {
            type: Number,
            required: false,
            min: 0
        },
        deliveryTime: {
            type: String,
            required: true
        },
        cost: {
            type: Number,
            required: false,
            min: 0
        }
    },
    vendor: {
        _id: {
            type: mongoose_1.default.Schema.Types.ObjectId,
            ref: 'FurnitureVendor',
            required: true
        },
        companyName: {
            type: String,
            required: true
        },
        email: {
            type: String,
            required: true
        },
        rating: {
            type: Number,
            default: 0,
            min: 0,
            max: 5
        }
    },
    rating: {
        type: Number,
        default: 0,
        min: 0,
        max: 5
    },
    reviewCount: {
        type: Number,
        default: 0,
        min: 0
    },
    totalSales: {
        type: Number,
        default: 0,
        min: 0
    },
    status: {
        type: String,
        enum: ['active', 'inactive', 'out_of_stock', 'discontinued'],
        default: 'active'
    },
    isNewProduct: {
        type: Boolean,
        default: true
    },
    isFeatured: {
        type: Boolean,
        default: false
    },
    isBestSeller: {
        type: Boolean,
        default: false
    },
    isOnSale: {
        type: Boolean,
        default: false
    }
}, {
    timestamps: true
});
// Indexes for better query performance
FurnitureSchema.index({ category: 1, status: 1 });
FurnitureSchema.index({ vendor: 1 });
FurnitureSchema.index({ price: 1 });
FurnitureSchema.index({ rating: -1 });
FurnitureSchema.index({ createdAt: -1 });
FurnitureSchema.index({ isFeatured: 1, status: 1 });
FurnitureSchema.index({ isNewProduct: 1, status: 1 });
FurnitureSchema.index({ isBestSeller: 1, status: 1 });
exports.default = mongoose_1.default.model('Furniture', FurnitureSchema);
