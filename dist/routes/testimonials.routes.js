"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const testimonials_controller_1 = require("../controllers/testimonials.controller");
const router = (0, express_1.Router)();
// Public routes - no authentication required
router.get('/', testimonials_controller_1.getAllTestimonials);
router.get('/featured', testimonials_controller_1.getFeaturedTestimonials);
exports.default = router;
