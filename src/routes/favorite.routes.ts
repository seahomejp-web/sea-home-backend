import { Router } from 'express';
import {
  addFavorite,
  removeFavorite,
  getMyFavorites,
  checkFavorite,
  getCompanyFavorites,
} from '../controllers/favorite.controller';
import { authMiddleware } from '../middleware/auth';

const router = Router();

router.use(authMiddleware);

router.post('/:apartmentId', addFavorite);
router.delete('/:apartmentId', removeFavorite);
router.get('/me', getMyFavorites);
router.get('/check/:apartmentId', checkFavorite);
router.get('/company/:companyId', authMiddleware, getCompanyFavorites);

export default router;