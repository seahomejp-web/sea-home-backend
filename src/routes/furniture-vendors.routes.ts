import { Router } from 'express';
import { authMiddleware, isAdmin, requireRole } from '../middleware/auth';
import {
  registerFurnitureVendor,
  loginFurnitureVendor,
  getFurnitureVendors,
  getFurnitureVendorById,
  updateFurnitureVendor,
  deleteFurnitureVendor,
  getFurnitureVendorStats,
  getVendorStats,
  getVendorOrders,
  getVendorCustomers,
  getVendorInventory,
  getVendorPayments,
  getVendorPromotions,
  getVendorAnalytics,
  getVendorSettings,
  getVendorDeliveries
} from '../controllers/furniture-vendors.controller';

const router = Router();

// Public routes
router.post('/register', registerFurnitureVendor);
router.post('/login', loginFurnitureVendor);

// Protected routes - allow furniture_vendor role or admin
router.use(authMiddleware);
router.use(requireRole(['furniture_vendor', 'admin']));

// Vendor routes
router.get('/profile', getFurnitureVendorById);
router.put('/profile', updateFurnitureVendor);
router.get('/stats', getVendorStats);
router.get('/orders', getVendorOrders);
router.get('/customers', getVendorCustomers);
router.get('/inventory', getVendorInventory);
router.get('/payments', getVendorPayments);
router.get('/promotions', getVendorPromotions);
router.get('/analytics', getVendorAnalytics);
router.get('/settings', getVendorSettings);
router.get('/deliveries', getVendorDeliveries);

// Admin routes (must be placed after vendor routes to avoid conflicts)
router.get('/', isAdmin, getFurnitureVendors);
router.get('/:id', isAdmin, getFurnitureVendorById);
router.put('/:id', isAdmin, updateFurnitureVendor);
router.delete('/:id', isAdmin, deleteFurnitureVendor);

export default router;
