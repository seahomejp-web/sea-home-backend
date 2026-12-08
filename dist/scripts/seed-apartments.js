"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const apartment_model_1 = __importDefault(require("../models/apartment.model"));
const user_model_1 = __importDefault(require("../models/user.model"));
// Sample apartment data matching the current Apartment schema
const sampleApartments = [
    {
        title: 'Modern 1K Apartment in Shibuya',
        type: 'apartment',
        description: 'A cozy 1K apartment located in the heart of Shibuya, perfect for students and young professionals.',
        rent: 85000,
        deposit: 170000,
        keyMoney: 85000,
        maintenanceFee: 8000,
        rentItems: [
            { information: 'Rent', price: 85000 },
            { information: 'Maintenance Fee', price: 8000 },
        ],
        initialCostItems: [
            { information: 'Deposit', price: 170000 },
            { information: 'Key Money', price: 85000 },
            { information: 'Agency Fee', price: 85000 },
        ],
        layout: '1K',
        bedrooms: 1,
        area: 25,
        availableFrom: new Date('2026-05-01'),
        availableTo: undefined,
        propertyAddress: 'Shibuya, Tokyo, Japan',
        location: 'Shibuya, Tokyo, Japan',
        googleMapsUrl: 'https://maps.google.com/?q=35.6598,139.7036',
        nearbyStations: [
            {
                name: 'Shibuya Station',
                line: 'JR Yamanote Line',
                distanceKm: 0.6,
                walkingMinutes: 8,
            },
        ],
        amenities: [
            'Air Conditioning',
            'Heating',
            'Kitchen',
            'Balcony',
            'Elevator',
            'Security System',
            'Internet Ready',
            'Washing Machine',
        ],
        visaType: 'Student/Work Visa',
        isFeatured: true,
        latitude: 35.6598,
        longitude: 139.7036,
        images: ['https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=500'],
        contactEmail: 'info@seahome.jp',
        contactPhone: '+81-3-1234-5678',
        agentName: 'SeaHome Agent',
        roomNumbers: ['101'],
        additionalDetails: 'Ideal for students and young professionals.',
        company: '',
        status: 'active',
    },
    {
        title: 'Spacious 2LDK in Shinjuku',
        type: 'apartment',
        description: 'A beautiful 2LDK apartment in Shinjuku with great amenities and convenient access to multiple train lines.',
        rent: 120000,
        deposit: 240000,
        keyMoney: 120000,
        maintenanceFee: 10000,
        rentItems: [
            { information: 'Rent', price: 120000 },
            { information: 'Maintenance Fee', price: 10000 },
        ],
        initialCostItems: [
            { information: 'Deposit', price: 240000 },
            { information: 'Key Money', price: 120000 },
            { information: 'Agency Fee', price: 120000 },
        ],
        layout: '2LDK',
        bedrooms: 2,
        area: 45,
        availableFrom: new Date('2026-05-10'),
        propertyAddress: 'Shinjuku, Tokyo, Japan',
        location: 'Shinjuku, Tokyo, Japan',
        googleMapsUrl: 'https://maps.google.com/?q=35.6938,139.7034',
        nearbyStations: [
            {
                name: 'Shinjuku Station',
                line: 'JR Yamanote Line',
                distanceKm: 0.7,
                walkingMinutes: 9,
            },
        ],
        amenities: [
            'Air Conditioning',
            'Heating',
            'Kitchen',
            'Balcony',
            'Garden',
            'Parking',
            'Elevator',
            'Security System',
            'Internet Ready',
            'Washing Machine',
            'Dishwasher',
            'Furnished',
        ],
        visaType: 'Student/Work Visa',
        isFeatured: true,
        latitude: 35.6938,
        longitude: 139.7034,
        images: ['https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=500'],
        contactEmail: 'info@seahome.jp',
        contactPhone: '+81-3-1234-5678',
        agentName: 'SeaHome Agent',
        roomNumbers: ['202'],
        additionalDetails: 'Convenient access to multiple train lines.',
        company: '',
        status: 'active',
    },
    {
        title: 'Cozy Studio in Harajuku',
        type: 'apartment',
        description: 'A charming studio apartment in trendy Harajuku, perfect for fashion enthusiasts and creatives.',
        rent: 75000,
        deposit: 150000,
        keyMoney: 75000,
        maintenanceFee: 7000,
        rentItems: [
            { information: 'Rent', price: 75000 },
            { information: 'Maintenance Fee', price: 7000 },
        ],
        initialCostItems: [
            { information: 'Deposit', price: 150000 },
            { information: 'Key Money', price: 75000 },
            { information: 'Agency Fee', price: 75000 },
        ],
        layout: '1R',
        bedrooms: 1,
        area: 20,
        availableFrom: new Date('2026-05-15'),
        propertyAddress: 'Harajuku, Tokyo, Japan',
        location: 'Harajuku, Tokyo, Japan',
        googleMapsUrl: 'https://maps.google.com/?q=35.6704,139.7026',
        nearbyStations: [
            {
                name: 'Harajuku Station',
                line: 'JR Yamanote Line',
                distanceKm: 0.5,
                walkingMinutes: 7,
            },
        ],
        amenities: [
            'Air Conditioning',
            'Heating',
            'Kitchen',
            'Balcony',
            'Security System',
            'Internet Ready',
            'Washing Machine',
            'Furnished',
        ],
        visaType: 'Student/Work Visa',
        isFeatured: false,
        latitude: 35.6704,
        longitude: 139.7026,
        images: ['https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=500'],
        contactEmail: 'info@seahome.jp',
        contactPhone: '+81-3-1234-5678',
        agentName: 'SeaHome Agent',
        roomNumbers: ['303'],
        additionalDetails: 'Perfect for creatives and fashion lovers.',
        company: '',
        status: 'active',
    },
];
function seedApartments() {
    return __awaiter(this, void 0, void 0, function* () {
        try {
            yield mongoose_1.default.connect('mongodb://127.0.0.1:27017');
            const existingCompany = yield user_model_1.default.findOne({ role: 'company' });
            let companyId;
            if (existingCompany) {
                companyId = existingCompany._id.toString();
                console.log('Using existing company:', existingCompany.name);
            }
            else {
                const company = new user_model_1.default({
                    name: 'SeaHome Real Estate Agency',
                    email: 'info@seahome.jp',
                    password: 'hashedpassword123',
                    role: 'company',
                    phone: '+81-3-1234-5678',
                    isVerified: true,
                });
                const savedCompany = yield company.save();
                companyId = savedCompany._id.toString();
                console.log('Created new company:', savedCompany.name);
            }
            const sampleApartmentsWithCompany = sampleApartments.map((apt) => (Object.assign(Object.assign({}, apt), { company: companyId, contactEmail: apt.contactEmail || 'info@seahome.jp', contactPhone: apt.contactPhone || '+81-3-1234-5678' })));
            yield apartment_model_1.default.deleteMany({});
            console.log('Cleared existing apartments');
            const insertedApartments = yield apartment_model_1.default.insertMany(sampleApartmentsWithCompany);
            console.log(`Successfully inserted ${insertedApartments.length} apartments`);
            insertedApartments.forEach((apt) => {
                console.log(`${apt.title}: ${apt._id}`);
            });
            console.log('Seeding completed successfully!');
        }
        catch (error) {
            console.error('Error seeding apartments:', error);
        }
        finally {
            yield mongoose_1.default.connection.close();
        }
    });
}
seedApartments();
