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
const db_config_1 = __importDefault(require("../config/db.config"));
const apartment_application_model_1 = __importDefault(require("../models/apartment-application.model"));
function run() {
    return __awaiter(this, void 0, void 0, function* () {
        var _a, _b, _c, _d, _e;
        try {
            yield (0, db_config_1.default)();
            const testUserId = new mongoose_1.default.Types.ObjectId('689de707fb4199322c329a05');
            const testApartmentId = new mongoose_1.default.Types.ObjectId('69cdea414dbc4ddbcceac084');
            const doc = yield apartment_application_model_1.default.create({
                user: testUserId,
                apartment: testApartmentId,
                status: 'pending',
                personalInfo: {
                    desiredMoveInDate: new Date('2025-09-01'),
                    firstName: 'Test',
                    lastName: 'Applicant',
                    email: 'test.applicant@example.com',
                    phone: '+81-90-0000-0000',
                    currentAddress: 'Tokyo, Japan',
                },
                employmentInfo: {
                    occupation: 'Engineer',
                    companyName: 'Test Corp',
                    monthlySalary: 500000,
                },
                emergencyContactJapan: {
                    name: 'Taro Yamada',
                    relationship: 'Friend',
                    phone: '+81-80-1111-2222',
                },
                emergencyContactHomeCountry: {
                    name: 'Home Contact',
                    relationship: 'Parent',
                    phone: '+1-555-123-4567',
                },
                documents: {
                    residentCard: [{ name: 'resident-card.jpg' }],
                    passport: [{ name: 'passport.jpg' }],
                },
                trackingStage: 'application_taken',
                managementCompanyStatus: 'pending',
                guaranteeCompanyStatus: 'pending',
                contractCancelled: false,
            });
            console.log('✅ Inserted test apartment application with _id:', ((_b = (_a = doc._id) === null || _a === void 0 ? void 0 : _a.toString) === null || _b === void 0 ? void 0 : _b.call(_a)) || String(doc._id));
            console.log('DB:', ((_e = (_d = (_c = mongoose_1.default.connection.client) === null || _c === void 0 ? void 0 : _c.s) === null || _d === void 0 ? void 0 : _d.options) === null || _e === void 0 ? void 0 : _e.dbName) || 'sea-home-net-db');
            console.log('Collection: apartmentapplications');
        }
        catch (err) {
            console.error('❌ Failed to insert test application:', err);
        }
        finally {
            yield mongoose_1.default.connection.close();
        }
    });
}
run();
