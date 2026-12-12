import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import {
  register,
  login,
  logout,
  forgotPassword,
  resetPassword,
  resendOtp,
  verifyOtp,
  sendPhoneOtp,
  verifyPhoneOtp,
  debugUserStatus,
  testBackend,
  testEmailVerification,
  testLoginWithUnverifiedUser,
  googleAuth,
  refresh,
  logoutAll,
} from '../controllers/auth.controller';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.post('/logout', authMiddleware, logout);
router.post('/logout-all', authMiddleware, logoutAll);
router.post('/refresh', refresh);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.post('/verify-otp', verifyOtp);
router.post('/resend-otp', resendOtp);
router.post('/send-phone-otp', authMiddleware, sendPhoneOtp);
router.post('/verify-phone-otp', authMiddleware, verifyPhoneOtp);
router.post('/google', googleAuth);
router.post('/debug-user-status', debugUserStatus);
router.get('/test-backend', testBackend);
router.get('/test-email-verification', testEmailVerification);
router.post('/test-login-unverified', testLoginWithUnverifiedUser);

export default router;
