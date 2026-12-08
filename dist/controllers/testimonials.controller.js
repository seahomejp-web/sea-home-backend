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
Object.defineProperty(exports, "__esModule", { value: true });
exports.getFeaturedTestimonials = exports.getAllTestimonials = void 0;
// Simple testimonials controller - returns empty array for now
// This prevents 404 errors on the frontend
const getAllTestimonials = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { language, limit, featured, sort } = req.query;
        // For now, return empty array
        // TODO: Implement testimonials model and database storage if needed
        res.json({
            success: true,
            data: [],
            message: 'Testimonials feature coming soon'
        });
    }
    catch (error) {
        console.error('getAllTestimonials error:', error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch testimonials',
            data: []
        });
    }
});
exports.getAllTestimonials = getAllTestimonials;
const getFeaturedTestimonials = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        res.json({
            success: true,
            data: [],
            message: 'Featured testimonials coming soon'
        });
    }
    catch (error) {
        console.error('getFeaturedTestimonials error:', error.message);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch featured testimonials',
            data: []
        });
    }
});
exports.getFeaturedTestimonials = getFeaturedTestimonials;
