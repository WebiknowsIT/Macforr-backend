const express = require('express');
const authController = require('../auth/auth.controller');
const authMiddleware = require('../../shared/middlewares/auth.middleware');

const router = express.Router();

router.post('/register', authController.registerInvestor);
router.post('/login', authController.requestInvestorOtp);
router.post('/verify-login', authController.verifyInvestorOtp);
router.post('/refresh-token', authController.refreshToken);
router.get('/profile', authMiddleware, authController.getProfile);
router.post('/logout', authMiddleware, authController.logout);

module.exports = router;
