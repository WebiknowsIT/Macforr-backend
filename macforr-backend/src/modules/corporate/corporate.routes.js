const express = require('express');
const authController = require('../auth/auth.controller');
const authMiddleware = require('../../shared/middlewares/auth.middleware');

const router = express.Router();

router.post('/register', authController.registerCorporate);
router.post('/login', authController.requestCorporateOtp);
router.post('/verify-login', authController.verifyCorporateOtp);
router.post('/refresh-token', authController.refreshToken);
router.get('/profile', authMiddleware, authController.getProfile);
router.post('/logout', authMiddleware, authController.logout);

module.exports = router;
