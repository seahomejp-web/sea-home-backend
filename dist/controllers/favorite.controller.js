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
exports.getCompanyFavorites = exports.checkFavorite = exports.getMyFavorites = exports.removeFavorite = exports.addFavorite = void 0;
const favorite_model_1 = __importDefault(require("../models/favorite.model"));
const apartment_model_1 = __importDefault(require("../models/apartment.model"));
const socket_1 = require("../utils/socket");
// POST /api/favorites/:apartmentId
// export const addFavorite = async (req: AuthedRequest, res: Response) => {
//   try {
//     if (!req.user) return res.status(401).json({ message: 'Unauthorized' });
//     const { apartmentId } = req.params;
//     const userId = req.user.id;
//     const apartment = await Apartment.findById(apartmentId).select('company title');
//     if (!apartment || apartment.deletedAt) {
//       return res.status(404).json({ message: 'Apartment not found' });
//     }
//     const favorite = await Favorite.create({
//       user: userId,
//       apartment: apartmentId,
//     });
//     // Real-time notification to company & admin
//     const io = getSocketIO();
//     io.emit('notification', {
//       type: 'favorite_added',
//       userId,
//       apartmentId,
//       companyId: apartment.company,
//       message: `A user added apartment "${apartment.title}" to favorites`,
//     });
//     res.status(201).json({ success: true, data: favorite, message: 'Added to favorites' });
//   } catch (err: any) {
//     // Handle duplicate key error (unique index)
//     if (err.code === 11000) {
//       return res.status(409).json({ message: 'Already in favorites' });
//     }
//     console.error('addFavorite error:', err.message || err);
//     res.status(500).json({ message: 'Failed to add to favorites' });
//   }
// };
const addFavorite = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        if (!req.user)
            return res.status(401).json({ message: 'Unauthorized' });
        const { apartmentId } = req.params;
        const userId = req.user.id;
        const apartment = yield apartment_model_1.default.findById(apartmentId).select('company title');
        if (!apartment)
            return res.status(404).json({ message: 'Apartment not found' });
        const favorite = yield favorite_model_1.default.create({ user: userId, apartment: apartmentId });
        const io = (0, socket_1.getSocketIO)();
        const companyRoom = `user_${apartment.company}`;
        const adminRoom = `role_admin`;
        // Notify the company that owns the apartment
        io.to(companyRoom).emit('notification', {
            type: 'favorite_added',
            userId,
            apartmentId,
            message: `A user added apartment "${apartment.title}" to favorites`,
        });
        // Notify all admins
        io.to(adminRoom).emit('notification', {
            type: 'favorite_added_admin',
            apartmentId,
            userId,
            message: `A user added an apartment to favorites`,
        });
        res.status(201).json({ success: true, data: favorite, message: 'Added to favorites' });
    }
    catch (err) {
        console.error('addFavorite error:', err);
        // Handle duplicate key error
        if (err.code === 11000) {
            return res
                .status(409)
                .json({ message: 'This apartment is already in your favorites.' });
        }
        res.status(500).json({ message: `Failed to add to favorites: ${err.message || err}` });
    }
});
exports.addFavorite = addFavorite;
// DELETE /api/favorites/:apartmentId
const removeFavorite = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        if (!req.user)
            return res.status(401).json({ message: 'Unauthorized' });
        const { apartmentId } = req.params;
        const userId = req.user.id;
        const removed = yield favorite_model_1.default.findOneAndDelete({ user: userId, apartment: apartmentId });
        if (!removed) {
            return res.status(404).json({ message: 'Favorite not found' });
        }
        res.json({ success: true, message: 'Removed from favorites' });
    }
    catch (err) {
        console.error('removeFavorite error:', err.message || err);
        res.status(500).json({ message: 'Failed to remove from favorites' });
    }
});
exports.removeFavorite = removeFavorite;
// GET /api/favorites/me?page=&limit=
const getMyFavorites = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        if (!req.user)
            return res.status(401).json({ message: 'Unauthorized' });
        const page = parseInt(req.query.page || '1', 10);
        const limit = parseInt(req.query.limit || '10', 10);
        const skip = (page - 1) * limit;
        const [total, favorites] = yield Promise.all([
            favorite_model_1.default.countDocuments({ user: req.user.id }),
            favorite_model_1.default.find({ user: req.user.id })
                .populate({
                path: 'apartment',
                select: 'title location rent images company status deletedAt',
                populate: { path: 'company', select: 'name email' },
            })
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit),
        ]);
        res.json({
            success: true,
            data: favorites,
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit),
            },
        });
    }
    catch (err) {
        console.error('getMyFavorites error:', err.message || err);
        res.status(500).json({ message: 'Failed to get favorites' });
    }
});
exports.getMyFavorites = getMyFavorites;
// (Optional) GET /api/favorites/check/:apartmentId
// to quickly know if the given apartment is already in favorites
const checkFavorite = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        if (!req.user)
            return res.status(401).json({ message: 'Unauthorized' });
        const { apartmentId } = req.params;
        const exists = yield favorite_model_1.default.exists({ user: req.user.id, apartment: apartmentId });
        res.json({ success: true, favorited: !!exists });
    }
    catch (err) {
        console.error('checkFavorite error:', err.message || err);
        res.status(500).json({ message: 'Failed to check favorite' });
    }
});
exports.checkFavorite = checkFavorite;
// GET /api/favorites/company/:companyId
const getCompanyFavorites = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { companyId } = req.params;
        // Find all apartments owned by the company
        const favorites = yield favorite_model_1.default.find()
            .populate({
            path: 'apartment',
            match: { company: companyId }, // only apartments by this company
            populate: { path: 'company', select: 'name email' },
        })
            .populate('user', 'name email');
        // Filter out null apartments (due to match)
        const companyFavorites = favorites.filter(fav => fav.apartment !== null);
        res.json({ success: true, data: companyFavorites });
    }
    catch (err) {
        console.error('getCompanyFavorites error:', err.message || err);
        res.status(500).json({ message: 'Failed to get company favorites' });
    }
});
exports.getCompanyFavorites = getCompanyFavorites;
