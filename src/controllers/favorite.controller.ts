import { RequestHandler } from 'express';
import Favorite from '../models/favorite.model';
import Apartment from '../models/apartment.model';
import { getSocketIO } from '../utils/socket';
import { logActivity } from '../utils/activityLogger';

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

export const addFavorite: RequestHandler = async (req, res) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthorized' });

    const { apartmentId } = req.params;
    const userId = req.user.id;

    const apartment = await Apartment.findById(apartmentId).select('company title');
    if (!apartment) return res.status(404).json({ message: 'Apartment not found' });

    const favorite = await Favorite.create({ user: userId, apartment: apartmentId });

    const io = getSocketIO();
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

    await logActivity({
      actorId: userId,
      actorRole: req.user.role || 'user',
      actorName: (req.user as any).name || (req.user as any).email || 'User',
      targetUserId: userId,
      targetCompanyId: apartment.company as any,
      category: 'favorite',
      action: 'liked',
      title: 'Property Added to Favorites',
      description: `Liked / saved "${apartment.title}" to favorites.`,
      referenceId: String(apartment._id).slice(-8).toUpperCase(),
      propertyTitle: apartment.title || '',
    });

    res.status(201).json({ success: true, data: favorite, message: 'Added to favorites' });
  } catch (err: any) {
    console.error('addFavorite error:', err);

    // Handle duplicate key error
    if (err.code === 11000) {
      return res
        .status(409)
        .json({ message: 'This apartment is already in your favorites.' });
    }

    res.status(500).json({ message: `Failed to add to favorites: ${err.message || err}` });
  }
};

// DELETE /api/favorites/:apartmentId
export const removeFavorite: RequestHandler = async (req, res) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthorized' });

    const { apartmentId } = req.params;
    const userId = req.user.id;

    const removed = await Favorite.findOneAndDelete({ user: userId, apartment: apartmentId });
    if (!removed) {
      return res.status(404).json({ message: 'Favorite not found' });
    }

    const apt = await Apartment.findById(apartmentId).select('company title').lean().catch(() => null);
    await logActivity({
      actorId: userId,
      actorRole: req.user.role || 'user',
      actorName: (req.user as any).name || (req.user as any).email || 'User',
      targetUserId: userId,
      targetCompanyId: (apt as any)?.company,
      category: 'favorite',
      action: 'unliked',
      title: 'Property Removed from Favorites',
      description: `Removed "${(apt as any)?.title || 'Property'}" from favorites.`,
      referenceId: String(apartmentId).slice(-8).toUpperCase(),
      propertyTitle: (apt as any)?.title || '',
    });

    res.json({ success: true, message: 'Removed from favorites' });
  } catch (err: any) {
    console.error('removeFavorite error:', err.message || err);
    res.status(500).json({ message: 'Failed to remove from favorites' });
  }
};

// GET /api/favorites/me?page=&limit=
export const getMyFavorites: RequestHandler = async (req, res) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthorized' });

    const page = parseInt((req.query.page as string) || '1', 10);
    const limit = parseInt((req.query.limit as string) || '10', 10);
    const skip = (page - 1) * limit;

    const [total, favorites] = await Promise.all([
      Favorite.countDocuments({ user: req.user.id }),
      Favorite.find({ user: req.user.id })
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
  } catch (err: any) {
    console.error('getMyFavorites error:', err.message || err);
    res.status(500).json({ message: 'Failed to get favorites' });
  }
};

// (Optional) GET /api/favorites/check/:apartmentId
// to quickly know if the given apartment is already in favorites
export const checkFavorite: RequestHandler = async (req, res) => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Unauthorized' });

    const { apartmentId } = req.params;
    const exists = await Favorite.exists({ user: req.user.id, apartment: apartmentId });

    res.json({ success: true, favorited: !!exists });
  } catch (err: any) {
    console.error('checkFavorite error:', err.message || err);
    res.status(500).json({ message: 'Failed to check favorite' });
  }
};

// GET /api/favorites/company/:companyId
export const getCompanyFavorites: RequestHandler = async (req, res) => {
  try {
    const { companyId } = req.params;

    // Find all apartments owned by the company
    const favorites = await Favorite.find()
      .populate({
        path: 'apartment',
        match: { company: companyId }, // only apartments by this company
        populate: { path: 'company', select: 'name email' },
      })
      .populate('user', 'name email');

    // Filter out null apartments (due to match)
    const companyFavorites = favorites.filter(fav => fav.apartment !== null);

    res.json({ success: true, data: companyFavorites });
  } catch (err: any) {
    console.error('getCompanyFavorites error:', err.message || err);
    res.status(500).json({ message: 'Failed to get company favorites' });
  }
};
