const express = require('express');
const investorAuthController = require('./controllers/auth.controller');
const profileController = require('./controllers/profile.controller');
const authMiddleware = require('../../shared/middlewares/auth.middleware');
const roleMiddleware = require('../../shared/middlewares/role.middleware');
const signupTokenMiddleware = require('../../shared/middlewares/signupToken.middleware');
const signupController = require('./controllers/signup.controller');
const kycController = require('./controllers/kyc.controller');
const unlistedSharesController = require('./controllers/unlistedShares.controller');
const insightsController = require('./controllers/insights.controller');
const transactionsController = require('./controllers/transactions.controller');
const goldController = require('./controllers/gold.controller');
const portfolioController = require('./controllers/portfolio.controller');
const {
  createNotificationInboxController,
} = require('../auth/controllers/notificationInbox.controller');
const { createDevicesController } = require('../auth/controllers/devices.controller');
const { createDeviceTokensController } = require('../auth/controllers/deviceTokens.controller');
const { createAppVersionController } = require('../auth/controllers/appVersion.controller');
const {
  handleMulterUpload,
  uploadInvestorKycCml,
  uploadInvestorKycCoi,
} = require('../../shared/middlewares/upload.middleware');

const router = express.Router();
const devicesController = createDevicesController('investor');
const deviceTokensController = createDeviceTokensController('investor');
const notificationInboxController = createNotificationInboxController('investor');
const investorAccess = [authMiddleware, roleMiddleware('investor')];

router.post('/signup/phone', signupController.submitPhone);
router.post('/signup/verify-phone-otp', signupTokenMiddleware, signupController.verifyPhoneOtp);
router.post('/signup/resend-otp', signupTokenMiddleware, signupController.resendOtp);
router.post('/signup/email', signupTokenMiddleware, signupController.submitEmail);
router.post('/signup/verify-email-otp', signupTokenMiddleware, signupController.verifyEmailOtp);
router.post('/signup/mpin', signupTokenMiddleware, signupController.setMpin);
router.post('/signup/pan', signupTokenMiddleware, signupController.submitPan);
router.get('/signup/status', signupTokenMiddleware, signupController.getSignupStatus);

router.post('/check-user', investorAuthController.checkUserExists);
router.get('/app-version', createAppVersionController('investor'));
router.post('/login', investorAuthController.login);
router.post('/login/verify-device', investorAuthController.verifyLoginDevice);
router.post('/login/resend-device-otp', investorAuthController.resendLoginDeviceOtp);
router.post('/forgot-mpin', investorAuthController.requestForgotMpinOtp);
router.post('/forgot-mpin/verify-otp', investorAuthController.verifyForgotMpinOtp);
router.post('/forgot-mpin/reset', investorAuthController.resetForgotMpin);
router.post('/refresh-token', investorAuthController.refreshToken);
router.get('/profile', authMiddleware, profileController.getProfile);
router.put('/profile/bank', authMiddleware, profileController.changeBankAccount);
router.post('/logout', authMiddleware, investorAuthController.logout);
router.get('/notifications', ...investorAccess, notificationInboxController.list);
router.delete('/notifications', ...investorAccess, notificationInboxController.remove);
router.get('/notifications/unread-count', ...investorAccess, notificationInboxController.unreadCount);
router.get('/notifications/settings', ...investorAccess, notificationInboxController.getSettings);
router.put('/notifications/settings', ...investorAccess, notificationInboxController.updateSettings);
router.patch('/notifications/read-all', ...investorAccess, notificationInboxController.markAllRead);
router.patch('/notifications/:id/read', ...investorAccess, notificationInboxController.markRead);

// Investor KYC (individual + company; flow from panType)
router.post('/kyc/aadhaar/digilocker/webhook', kycController.digilockerWebhook);
router.get('/kyc/status', ...investorAccess, kycController.getStatus);
router.get('/kyc/masters', ...investorAccess, kycController.listMasters);
router.post(
  '/kyc/aadhaar/digilocker/initialize',
  ...investorAccess,
  kycController.initializeDigilocker
);
router.post(
  '/kyc/aadhaar/digilocker/complete',
  ...investorAccess,
  kycController.completeDigilocker
);
router.put(
  '/kyc/coi',
  ...investorAccess,
  handleMulterUpload(
    uploadInvestorKycCoi,
    'COI (PDF/JPEG/PNG) and authorized person signature (JPEG/PNG/WebP), each max 10MB.'
  ),
  kycController.uploadCoi
);
router.put('/kyc/bank', ...investorAccess, kycController.verifyBank);
router.put(
  '/kyc/demat',
  ...investorAccess,
  handleMulterUpload(uploadInvestorKycCml, 'CML must be JPEG or PDF, 5MB or smaller.'),
  kycController.verifyDemat
);
router.put('/kyc/profile', ...investorAccess, kycController.saveProfile);

// Biometric / trusted devices
router.post('/devices/biometric-login', devicesController.biometricLogin);
router.post('/devices/challenge', devicesController.createChallenge);
router.post('/devices/register', authMiddleware, devicesController.register);
router.get('/devices', authMiddleware, devicesController.list);
router.put('/devices/:deviceId', authMiddleware, devicesController.update);
router.delete('/devices/:deviceId', authMiddleware, devicesController.revoke);
router.post('/device-tokens', ...investorAccess, deviceTokensController.save);
router.delete('/device-tokens', ...investorAccess, deviceTokensController.remove);

router.get('/portfolio', ...investorAccess, portfolioController.getPortfolio);
router.get('/portfolio/detail', ...investorAccess, portfolioController.getPortfolioDetail);
router.get('/portfolio/private-holdings', ...investorAccess, portfolioController.getPrivateHoldings);
router.get(
  '/portfolio/private-holdings/:id',
  ...investorAccess,
  portfolioController.getPrivateHolding
);

router.get('/unlisted-shares', authMiddleware, unlistedSharesController.index);
router.get('/unlisted-shares/:id/pricing', authMiddleware, unlistedSharesController.pricing);
router.get('/unlisted-shares/:id/price-history', authMiddleware, unlistedSharesController.priceHistory);
router.post('/unlisted-shares/:id/quote', authMiddleware, unlistedSharesController.quote);
router.get('/unlisted-shares/:id', authMiddleware, unlistedSharesController.show);
router.get('/insights', authMiddleware, insightsController.index);
router.get('/insights/:id', authMiddleware, insightsController.show);
router.get('/transactions', authMiddleware, transactionsController.index);
router.get('/transactions/:id', authMiddleware, transactionsController.show);
router.post('/transactions/initiate', authMiddleware, transactionsController.initiate);
router.post('/transactions/:id/status', authMiddleware, transactionsController.updateStatus);

// SafeGold digital gold (Bearer = Macforr investor token; SafeGold token stays server-side)
router.post('/gold/register', ...investorAccess, goldController.register);
router.get('/gold/overview', ...investorAccess, goldController.overview);
router.get('/gold/price-history', ...investorAccess, goldController.priceHistory);
router.get('/gold/wallet', ...investorAccess, goldController.wallet);
router.get('/gold/transactions', ...investorAccess, goldController.transactions);
router.get('/gold/buy-price', ...investorAccess, goldController.buyPrice);
router.post('/gold/buy/verify', ...investorAccess, goldController.buyVerify);
router.post('/gold/buy/confirm', ...investorAccess, goldController.buyConfirm);
router.post('/gold/buy/:txId/pay', ...investorAccess, goldController.startGoldBuyPayment);
router.post('/gold/buy/:txId/pay/verify', ...investorAccess, goldController.verifyGoldBuyPayment);
router.get('/gold/buy/:txId/status', ...investorAccess, goldController.buyStatus);
router.get('/gold/transactions/:txId/invoice', ...investorAccess, goldController.invoice);
router.get('/gold/sell-price', ...investorAccess, goldController.sellPrice);
router.post('/gold/sell/verify', ...investorAccess, goldController.sellVerify);
router.post('/gold/sell/confirm', ...investorAccess, goldController.sellConfirm);
router.get('/gold/sell/:txId/status', ...investorAccess, goldController.sellStatus);

// Gold SIP (Macforr-owned plan; each installment uses SafeGold buy APIs)
router.post('/gold/sip', ...investorAccess, goldController.createSip);
router.get('/gold/sip', ...investorAccess, goldController.listSips);
router.get('/gold/sip/:id', ...investorAccess, goldController.getSip);
router.post('/gold/sip/:id/pause', ...investorAccess, goldController.pauseSip);
router.post('/gold/sip/:id/resume', ...investorAccess, goldController.resumeSip);
router.post('/gold/sip/:id/cancel', ...investorAccess, goldController.cancelSip);
router.get('/gold/sip/:id/installments', ...investorAccess, goldController.listSipInstallments);
router.post('/gold/sip/:id/installments/run', ...investorAccess, goldController.runSipInstallment);

module.exports = router;
