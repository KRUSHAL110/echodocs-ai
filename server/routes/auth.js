const express = require('express');
const passport = require('passport');
const router = express.Router();
const { register, login, sendOtp, verifyOtp, getMe, updateProfile, deleteAccount, googleCallback } = require('../controllers/authController');
const { protect } = require('../middleware/auth');

// Email auth
router.post('/register', register);
router.post('/login', login);

// Phone OTP auth
router.post('/phone/send-otp', sendOtp);
router.post('/phone/verify-otp', verifyOtp);

// Profile
router.get('/me', protect, getMe);
router.put('/profile', protect, updateProfile);
router.delete('/account', protect, deleteAccount);

// Google OAuth
router.get('/google', passport.authenticate('google', { scope: ['profile', 'email'] }));
router.get('/google/callback',
  passport.authenticate('google', { failureRedirect: '/login?error=google_failed' }),
  googleCallback
);

module.exports = router;
