"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateAppointment = exports.validateInquiry = exports.validateApartment = exports.validateLogin = exports.validateRegister = void 0;
const joi_1 = __importDefault(require("joi"));
const validateRegister = (req, res, next) => {
    const schema = joi_1.default.object({
        name: joi_1.default.string().min(2).max(100).required(),
        email: joi_1.default.string().email().required(),
        password: joi_1.default.string().min(6).required(),
        role: joi_1.default.string().valid('user', 'company').required(),
        visaType: joi_1.default.string().optional(),
        phone: joi_1.default.string().optional()
    });
    const { error } = schema.validate(req.body);
    if (error) {
        res.status(400).json({
            success: false,
            message: error.details[0].message
        });
        return;
    }
    next();
};
exports.validateRegister = validateRegister;
const validateLogin = (req, res, next) => {
    const schema = joi_1.default.object({
        email: joi_1.default.string().email().required(),
        password: joi_1.default.string().required()
    });
    const { error } = schema.validate(req.body);
    if (error) {
        res.status(400).json({
            success: false,
            message: error.details[0].message
        });
        return;
    }
    next();
};
exports.validateLogin = validateLogin;
const validateApartment = (req, res, next) => {
    const schema = joi_1.default.object({
        title: joi_1.default.string().min(5).max(255).required(),
        description: joi_1.default.string().min(10).required(),
        rent: joi_1.default.number().positive().required(),
        deposit: joi_1.default.number().min(0).default(0),
        keyMoney: joi_1.default.number().min(0).default(0),
        maintenanceFee: joi_1.default.number().min(0).default(0),
        size: joi_1.default.number().positive().required(),
        layout: joi_1.default.string().required(),
        furnished: joi_1.default.boolean().default(false),
        visaFriendly: joi_1.default.boolean().default(false),
        petFriendly: joi_1.default.boolean().default(false),
        noGuarantor: joi_1.default.boolean().default(false),
        location: joi_1.default.string().required(),
        latitude: joi_1.default.number().min(-90).max(90).optional(),
        longitude: joi_1.default.number().min(-180).max(180).optional()
    });
    const { error } = schema.validate(req.body);
    if (error) {
        res.status(400).json({
            success: false,
            message: error.details[0].message
        });
        return;
    }
    next();
};
exports.validateApartment = validateApartment;
const validateInquiry = (req, res, next) => {
    const schema = joi_1.default.object({
        apartmentId: joi_1.default.number().positive().required(),
        message: joi_1.default.string().min(10).required()
    });
    const { error } = schema.validate(req.body);
    if (error) {
        res.status(400).json({
            success: false,
            message: error.details[0].message
        });
        return;
    }
    next();
};
exports.validateInquiry = validateInquiry;
const validateAppointment = (req, res, next) => {
    const schema = joi_1.default.object({
        apartmentId: joi_1.default.number().positive().required(),
        date: joi_1.default.date().iso().required(),
        time: joi_1.default.string().pattern(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/).required(),
        notes: joi_1.default.string().optional()
    });
    const { error } = schema.validate(req.body);
    if (error) {
        res.status(400).json({
            success: false,
            message: error.details[0].message
        });
        return;
    }
    next();
};
exports.validateAppointment = validateAppointment;
