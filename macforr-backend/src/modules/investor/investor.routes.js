const express = require('express');
const authController = require('../auth/auth.controller');
const authMiddleware = require('../../shared/middlewares/auth.middleware');
const signupTokenMiddleware = require('../../shared/middlewares/signupToken.middleware');
const signupController = require('./controllers/signup.controller');

const router = express.Router();

router.post('/signup/phone', signupController.submitPhone);
router.post('/signup/verify-phone-otp', signupTokenMiddleware, signupController.verifyPhoneOtp);
router.post('/signup/email', signupTokenMiddleware, signupController.submitEmail);
router.post('/signup/verify-email-otp', signupTokenMiddleware, signupController.verifyEmailOtp);
router.post('/signup/mpin', signupTokenMiddleware, signupController.setMpin);
router.post('/signup/pan', signupTokenMiddleware, signupController.submitPan);
router.get('/signup/status', signupTokenMiddleware, signupController.getSignupStatus);

router.post('/login', authController.investorMpinLogin);
router.post('/refresh-token', authController.refreshToken);
router.get('/profile', authMiddleware, authController.getProfile);
router.post('/logout', authMiddleware, authController.logout);

module.exports = router;
