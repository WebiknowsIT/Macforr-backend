const express = require('express');
const authController = require('../auth/auth.controller');
const authMiddleware = require('../../shared/middlewares/auth.middleware');
const roleMiddleware = require('../../shared/middlewares/role.middleware');
const signupTokenMiddleware = require('../../shared/middlewares/signupToken.middleware');
const requireSignupComplete = require('./middlewares/requireSignupComplete.middleware');
const requireMpinChanged = require('./middlewares/requireMpinChanged.middleware');
const corporateAuthController = require('./controllers/auth.controller');
const signupController = require('./controllers/signup.controller');
const kycController = require('./controllers/kyc.controller');
const onboardingController = require('./controllers/onboarding.controller');
const dashboardController = require('./controllers/dashboard.controller');
const investorsController = require('./controllers/investors.controller');
const loansController = require('./controllers/loans.controller');
const corporateCardsController = require('./controllers/corporateCards.controller');
const networkingController = require('./controllers/networking.controller');
const communitiesController = require('./controllers/communities.controller');
const ordersController = require('./controllers/orders.controller');
const profileController = require('./controllers/profile.controller');
const announcementsController = require('./controllers/announcements.controller');
const notificationsController = require('./controllers/notifications.controller');
const chatController = require('./controllers/chat.controller');
const analyticsController = require('./controllers/analytics.controller');
const { createAppVersionController } = require('../auth/controllers/appVersion.controller');
const { createDevicesController } = require('../auth/controllers/devices.controller');
const { createDeviceTokensController } = require('../auth/controllers/deviceTokens.controller');
const {
  createNotificationInboxController,
} = require('../auth/controllers/notificationInbox.controller');
const {
  uploadOrderDocumentPdf,
  uploadCorporateProfileDocumentPdf,
  uploadOnboardingSignatureImage,
  uploadOnboardingOrganizationDocument,
  uploadOnboardingProfileMedia,
  uploadOnboardingProfileBranding,
  uploadOnboardingProfileShowcase,
  uploadOnboardingShareholderCsv,
  uploadOnboardingFinancialDocument,
  uploadOnboardingDebtDocument,
  uploadNetworkingReelCreative,
  uploadCommunityAttachment,
  uploadCommunityImage,
  uploadCorporateAnnouncementMedia,
  handleMulterUpload,
} = require('../../shared/middlewares/upload.middleware');
const {
  validateListOrdersQuery,
  validateOrderParams,
  validateUploadDocument,
} = require('./middlewares/orders.validation');

const router = express.Router();
const corporateSessionAccess = [authMiddleware, roleMiddleware('corporate'), requireSignupComplete];
const corporateAccess = [...corporateSessionAccess, requireMpinChanged];
const devicesController = createDevicesController('corporate');
const deviceTokensController = createDeviceTokensController('corporate');
const notificationInboxController = createNotificationInboxController('corporate');

function optionalOnboardingProfileFields(upload) {
  return (req, res, next) => {
    const contentType = String(req.headers['content-type'] || '');
    if (!contentType.includes('multipart/form-data')) {
      return next();
    }

    return handleMulterUpload(upload, 'Media file must be 25MB or smaller.')(req, res, next);
  };
}

function optionalOnboardingDocument(req, res, next) {
  const contentType = String(req.headers['content-type'] || '');
  if (!contentType.includes('multipart/form-data')) {
    return next();
  }

  return handleMulterUpload(
    uploadOnboardingOrganizationDocument,
    'Capital document must be 10MB or smaller.'
  )(req, res, next);
}

function optionalAnnouncementMedia(req, res, next) {
  const contentType = String(req.headers['content-type'] || '');
  if (!contentType.includes('multipart/form-data')) {
    return next();
  }

  return handleMulterUpload(
    uploadCorporateAnnouncementMedia,
    'Each attachment must be 20MB or smaller.'
  )(req, res, next);
}

function optionalNetworkingReelFile(req, res, next) {
  const contentType = String(req.headers['content-type'] || '');
  if (!contentType.includes('multipart/form-data')) {
    return next();
  }

  return handleMulterUpload(
    uploadNetworkingReelCreative,
    'Reel creative must be 50MB or smaller.'
  )(req, res, next);
}

router.post('/register', authController.registerCorporate);

router.post('/signup/gst', signupController.submitGst);
router.post('/signup/email', signupTokenMiddleware, signupController.submitEmail);
router.post('/signup/verify-email-otp', signupTokenMiddleware, signupController.verifyEmailOtp);
router.post('/signup/phone', signupTokenMiddleware, signupController.submitPhone);
router.post('/signup/verify-phone-otp', signupTokenMiddleware, signupController.verifyPhoneOtp);
router.post('/signup/resend-otp', signupTokenMiddleware, signupController.resendOtp);
router.post('/signup/mpin', signupTokenMiddleware, signupController.setMpin);
router.get('/signup/status', signupTokenMiddleware, signupController.getSignupStatus);

router.post('/auth/gst', corporateAuthController.lookupGst);
router.post('/check-user', corporateAuthController.checkUserExists);
router.get('/app-version', createAppVersionController('corporate'));
router.post('/login/activate/request-otp', corporateAuthController.requestAccountActivationOtp);
router.post('/login/activate', corporateAuthController.activateAccount);
router.post('/login', corporateAuthController.login);
router.post('/login/verify-device', corporateAuthController.verifyLoginDevice);
router.post('/login/resend-device-otp', corporateAuthController.resendLoginDeviceOtp);
router.post('/forgot-mpin', corporateAuthController.requestForgotMpinOtp);
router.post('/forgot-mpin/verify-otp', corporateAuthController.verifyForgotMpinOtp);
router.post('/forgot-mpin/reset', corporateAuthController.resetForgotMpin);

router.post('/refresh-token', corporateAuthController.refreshToken);
router.get('/profile', authMiddleware, corporateAuthController.getProfile);
router.post('/logout', authMiddleware, corporateAuthController.logout);

// Profile Manage (Figma tabs)
router.get('/profile/manage', ...corporateAccess, profileController.getManage);
router.get('/profile/personal', ...corporateAccess, profileController.getPersonal);
router.put('/profile/personal', ...corporateAccess, profileController.updatePersonal);
router.get('/profile/company', ...corporateAccess, profileController.getCompany);
router.put('/profile/company', ...corporateAccess, profileController.updateCompany);
router.get('/profile/contacts', ...corporateAccess, profileController.getContacts);
router.post(
  '/profile/contacts/request-otp',
  ...corporateAccess,
  profileController.requestContactChangeOtp
);
router.post(
  '/profile/contacts/verify-otp',
  ...corporateAccess,
  profileController.verifyContactChangeOtp
);
router.get('/profile/portfolio', ...corporateAccess, profileController.getPortfolio);
router.get('/profile/assets', ...corporateAccess, profileController.getAssets);
router.get('/profile/documents', ...corporateAccess, profileController.getDocuments);
router.post(
  '/profile/documents',
  ...corporateAccess,
  uploadCorporateProfileDocumentPdf,
  profileController.uploadDocument
);

// Biometric / trusted devices
router.post('/devices/biometric-login', devicesController.biometricLogin);
router.post('/devices/challenge', devicesController.createChallenge);
router.post('/devices/register', authMiddleware, devicesController.register);
router.get('/devices', authMiddleware, devicesController.list);
router.put('/devices/:deviceId', authMiddleware, devicesController.update);
router.delete('/devices/:deviceId', authMiddleware, devicesController.revoke);
router.post('/device-tokens', ...corporateSessionAccess, deviceTokensController.save);
router.delete('/device-tokens', ...corporateSessionAccess, deviceTokensController.remove);
router.post('/mpin/change', ...corporateSessionAccess, corporateAuthController.changeMpin);

router.post('/onboarding/aadhaar/digilocker/webhook', onboardingController.digilockerWebhook);
router.get('/onboarding/status', ...corporateAccess, onboardingController.getStatus);
router.post('/onboarding/pan/verify', ...corporateAccess, onboardingController.verifyPan);
router.put('/onboarding/owner', ...corporateAccess, onboardingController.saveOwner);
router.post(
  '/onboarding/aadhaar/digilocker/initialize',
  ...corporateAccess,
  onboardingController.initializeDigilocker
);
router.post(
  '/onboarding/aadhaar/digilocker/complete',
  ...corporateAccess,
  onboardingController.completeDigilocker
);
router.put(
  '/onboarding/owner/signature',
  ...corporateAccess,
  handleMulterUpload(uploadOnboardingSignatureImage, 'Signature image must be 5MB or smaller.'),
  onboardingController.uploadESignature
);
router.put(
  '/onboarding/documents',
  ...corporateAccess,
  handleMulterUpload(
    uploadOnboardingOrganizationDocument,
    'Organization document must be 10MB or smaller.'
  ),
  onboardingController.uploadOrganizationDocument
);
router.delete(
  '/onboarding/documents',
  ...corporateAccess,
  onboardingController.deleteOtherOrganizationDocument
);
router.delete(
  '/onboarding/documents/:id',
  ...corporateAccess,
  onboardingController.deleteOrganizationDocument
);
router.post(
  '/onboarding/documents/complete',
  ...corporateAccess,
  onboardingController.completeOrganizationDocuments
);
router.get('/onboarding/masters', ...corporateAccess, onboardingController.listMasters);
router.put(
  '/onboarding/profile/registration',
  ...corporateAccess,
  onboardingController.saveCompanyRegistration
);
router.put(
  '/onboarding/profile/branding',
  ...corporateAccess,
  optionalOnboardingProfileFields(uploadOnboardingProfileBranding),
  onboardingController.saveCompanyProfileBranding
);
router.put(
  '/onboarding/profile/information',
  ...corporateAccess,
  onboardingController.saveCompanyProfileInformation
);
router.put(
  '/onboarding/profile/contact',
  ...corporateAccess,
  onboardingController.saveCompanyProfileContact
);
router.put(
  '/onboarding/profile/showcase',
  ...corporateAccess,
  optionalOnboardingProfileFields(uploadOnboardingProfileShowcase),
  onboardingController.saveCompanyProfileShowcase
);
router.put('/onboarding/profile', ...corporateAccess, onboardingController.saveCompanyProfile);
router.post(
  '/onboarding/profile/media',
  ...corporateAccess,
  handleMulterUpload(uploadOnboardingProfileMedia, 'Media file must be 25MB or smaller.'),
  onboardingController.uploadCompanyProfileMedia
);
router.post(
  '/onboarding/profile/complete',
  ...corporateAccess,
  onboardingController.completeCompanyProfile
);

router.get('/onboarding/capital', ...corporateAccess, onboardingController.getBusinessOverview);
router.put(
  '/onboarding/capital/authorized',
  ...corporateAccess,
  optionalOnboardingDocument,
  onboardingController.saveAuthorizedCapital
);
router.post(
  '/onboarding/capital/authorized/document',
  ...corporateAccess,
  handleMulterUpload(
    uploadOnboardingOrganizationDocument,
    'Capital document must be 10MB or smaller.'
  ),
  (req, _res, next) => {
    req.body.kind = 'authorized';
    next();
  },
  onboardingController.uploadCapitalDocument
);
router.put(
  '/onboarding/capital/paid-up',
  ...corporateAccess,
  optionalOnboardingDocument,
  onboardingController.savePaidUpCapital
);
router.post(
  '/onboarding/capital/paid-up/document',
  ...corporateAccess,
  handleMulterUpload(
    uploadOnboardingOrganizationDocument,
    'Capital document must be 10MB or smaller.'
  ),
  (req, _res, next) => {
    req.body.kind = 'paid_up';
    next();
  },
  onboardingController.uploadCapitalDocument
);
router.get(
  '/onboarding/capital/shareholders/template',
  ...corporateAccess,
  onboardingController.downloadShareholderTemplate
);
router.post(
  '/onboarding/capital/shareholders',
  ...corporateAccess,
  onboardingController.addShareholder
);
router.put(
  '/onboarding/capital/shareholders/:id',
  ...corporateAccess,
  onboardingController.updateShareholder
);
router.post(
  '/onboarding/capital/shareholders/upload',
  ...corporateAccess,
  handleMulterUpload(
    uploadOnboardingShareholderCsv,
    'Shareholder Excel/CSV must be 5MB or smaller.'
  ),
  onboardingController.uploadShareholders
);
router.delete(
  '/onboarding/capital/shareholders/:id',
  ...corporateAccess,
  onboardingController.deleteShareholder
);
router.post(
  '/onboarding/capital/complete',
  ...corporateAccess,
  onboardingController.completeBusinessOverview
);

router.get('/onboarding/financials', ...corporateAccess, onboardingController.getFinancialInformation);
router.put(
  '/onboarding/financials/documents',
  ...corporateAccess,
  handleMulterUpload(
    uploadOnboardingFinancialDocument,
    'Financial document must be 10MB or smaller.'
  ),
  onboardingController.uploadFinancialDocument
);
router.get(
  '/onboarding/financials/documents/:id',
  ...corporateAccess,
  onboardingController.getFinancialDocument
);
router.delete(
  '/onboarding/financials/documents/:id',
  ...corporateAccess,
  onboardingController.deleteFinancialDocument
);
router.post(
  '/onboarding/financials/complete',
  ...corporateAccess,
  onboardingController.completeFinancialInformation
);

router.get('/onboarding/debt', ...corporateAccess, onboardingController.getDebtStructure);
router.put(
  '/onboarding/debt/documents',
  ...corporateAccess,
  handleMulterUpload(
    uploadOnboardingDebtDocument,
    'Debt document must be 25MB or smaller.'
  ),
  onboardingController.uploadDebtDocument
);
router.delete(
  '/onboarding/debt/documents/:id',
  ...corporateAccess,
  onboardingController.deleteDebtDocument
);
router.post(
  '/onboarding/debt/complete',
  ...corporateAccess,
  onboardingController.completeDebtStructure
);

router.get('/kyc/status', ...corporateAccess, kycController.getStatus);
router.post('/kyc/aadhaar/send-otp', ...corporateAccess, kycController.sendAadhaarOtp);
router.post('/kyc/aadhaar/verify', ...corporateAccess, kycController.verifyAadhaarOtp);
router.get('/kyc/directors', ...corporateAccess, kycController.listDirectors);
router.post('/kyc/directors', ...corporateAccess, kycController.addDirector);
router.put('/kyc/directors/:id', ...corporateAccess, kycController.updateDirector);
router.delete('/kyc/directors/:id', ...corporateAccess, kycController.deleteDirector);
router.post('/kyc/documents', ...corporateAccess, kycController.uploadDocument);
router.post('/kyc/authorized-person', ...corporateAccess, kycController.saveAuthorizedPerson);
router.post('/kyc/bank', ...corporateAccess, kycController.saveBankDetails);
router.post('/kyc/demat', ...corporateAccess, kycController.saveDematDetails);
router.post('/kyc/submit', ...corporateAccess, kycController.submitKyc);

router.get('/dashboard', ...corporateAccess, dashboardController.getDashboard);
router.post('/chat/notify', ...corporateAccess, chatController.notifyChatMessage);
router.post('/analytics/events', ...corporateAccess, analyticsController.recordEvents);
router.get('/analytics/page', ...corporateAccess, analyticsController.getPageAnalytics);
router.get('/analytics/page/export', ...corporateAccess, analyticsController.exportPageAnalytics);
router.get('/analytics/reels/:id', ...corporateAccess, analyticsController.getReelAnalytics);
router.get('/notifications', ...corporateAccess, notificationInboxController.list);
router.delete('/notifications', ...corporateAccess, notificationInboxController.remove);
router.get('/notifications/unread-count', ...corporateAccess, notificationInboxController.unreadCount);
router.get('/notifications/settings', ...corporateAccess, notificationInboxController.getSettings);
router.put('/notifications/settings', ...corporateAccess, notificationInboxController.updateSettings);
router.patch('/notifications/read-all', ...corporateAccess, notificationInboxController.markAllRead);
router.patch('/notifications/:id/read', ...corporateAccess, notificationInboxController.markRead);
router.post(
  '/notifications/dispatch',
  ...corporateAccess,
  notificationsController.dispatchNotifications
);

router.get('/announcements/categories', ...corporateAccess, announcementsController.listCategories);
router.get('/announcements', ...corporateAccess, announcementsController.listAnnouncements);
router.get('/announcements/:id', ...corporateAccess, announcementsController.getAnnouncement);
router.post(
  '/announcements',
  ...corporateAccess,
  optionalAnnouncementMedia,
  announcementsController.createAnnouncement
);
router.put(
  '/announcements/:id',
  ...corporateAccess,
  optionalAnnouncementMedia,
  announcementsController.updateAnnouncement
);
router.post(
  '/announcements/:id/publish',
  ...corporateAccess,
  announcementsController.publishAnnouncement
);
router.delete('/announcements/:id', ...corporateAccess, announcementsController.deleteAnnouncement);

// Orders / Manage Orders (loan + corporate card applications)
router.get('/orders/summary', ...corporateAccess, ordersController.getSummary);
router.get(
  '/orders',
  ...corporateAccess,
  validateListOrdersQuery,
  ordersController.listOrders
);
router.get(
  '/orders/:serviceType/:id/documents',
  ...corporateAccess,
  validateOrderParams,
  ordersController.listDocuments
);
router.post(
  '/orders/:serviceType/:id/documents',
  ...corporateAccess,
  validateOrderParams,
  uploadOrderDocumentPdf,
  validateUploadDocument,
  ordersController.uploadDocument
);
router.post(
  '/orders/:serviceType/:id/documents/submit',
  ...corporateAccess,
  validateOrderParams,
  ordersController.submitDocuments
);
router.get(
  '/orders/by-key/:orderKey',
  ...corporateAccess,
  validateOrderParams,
  ordersController.getOrder
);
router.post(
  '/orders/by-key/:orderKey/cancel',
  ...corporateAccess,
  validateOrderParams,
  ordersController.cancelOrder
);
router.post(
  '/orders/:serviceType/:id/cancel',
  ...corporateAccess,
  validateOrderParams,
  ordersController.cancelOrder
);
router.get(
  '/orders/:serviceType/:id',
  ...corporateAccess,
  validateOrderParams,
  ordersController.getOrder
);

router.get('/investors', ...corporateAccess, investorsController.listInvestors);
router.post('/investors', ...corporateAccess, investorsController.addInvestor);
router.post('/investors/import', ...corporateAccess, investorsController.importInvestors);
router.get('/investors/:id', ...corporateAccess, investorsController.getInvestor);
router.put('/investors/:id', ...corporateAccess, investorsController.updateInvestor);
router.delete('/investors/:id', ...corporateAccess, investorsController.deleteInvestor);

router.get('/loans/filters', ...corporateAccess, loansController.getFilters);
router.get('/loans/applications', ...corporateAccess, loansController.listApplications);
router.get('/loans/applications/:id', ...corporateAccess, loansController.getApplication);
router.get('/loans', ...corporateAccess, loansController.listLoans);
router.get('/loans/:id', ...corporateAccess, loansController.getLoan);
router.post('/loans/:id/apply', ...corporateAccess, loansController.applyForLoan);

router.get('/corporate-cards/filters', ...corporateAccess, corporateCardsController.getFilters);
router.get('/corporate-cards/applications', ...corporateAccess, corporateCardsController.listApplications);
router.get('/corporate-cards/applications/:id', ...corporateAccess, corporateCardsController.getApplication);
router.post(
  '/corporate-cards/applications/:id/cancel',
  ...corporateAccess,
  corporateCardsController.cancelApplication
);
router.post('/corporate-cards/compare', ...corporateAccess, corporateCardsController.compareCards);
router.get('/corporate-cards', ...corporateAccess, corporateCardsController.listCards);
router.get('/corporate-cards/:id', ...corporateAccess, corporateCardsController.getCard);
router.post('/corporate-cards/:id/apply', ...corporateAccess, corporateCardsController.applyForCard);


router.get('/networking/reels/options', ...corporateAccess, networkingController.getReelOptions);
router.get('/networking/reels/report-reasons', ...corporateAccess, networkingController.getReelReportReasons);
router.post('/networking/reels/preview', ...corporateAccess, networkingController.previewReel);
router.post('/networking/reels/estimate', ...corporateAccess, networkingController.estimateCampaign);
router.get('/networking/reels/mine', ...corporateAccess, networkingController.listMyReels);
router.post(
  '/networking/reels',
  ...corporateAccess,
  handleMulterUpload(uploadNetworkingReelCreative, 'Reel creative must be 50MB or smaller.'),
  networkingController.createReelCampaign
);
router.get('/networking/reels', ...corporateAccess, networkingController.listReels);
router.get('/networking/reels/:id/performance', ...corporateAccess, networkingController.getReelPerformance);
router.put(
  '/networking/reels/:id/bid',
  ...corporateAccess,
  optionalNetworkingReelFile,
  networkingController.updateCampaignBid
);
router.post('/networking/reels/:id/pay', ...corporateAccess, networkingController.startReelPayment);
router.post(
  '/networking/reels/:id/pay/verify',
  ...corporateAccess,
  networkingController.verifyReelPayment
);
router.get('/networking/reels/:id', ...corporateAccess, networkingController.getMyReelCampaign);
router.delete('/networking/reels/:id', ...corporateAccess, networkingController.deleteReel);
router.post('/networking/reels/:id/save', ...corporateAccess, networkingController.saveReel);
router.delete('/networking/reels/:id/save', ...corporateAccess, networkingController.unsaveReel);
router.post('/networking/reels/:id/report', ...corporateAccess, networkingController.reportReel);

router.get('/networking/businesses', ...corporateAccess, networkingController.listBusinesses);
router.get('/networking/businesses/:id', ...corporateAccess, networkingController.getBusinessDetails);
router.post('/networking/businesses/:id/save', ...corporateAccess, networkingController.saveBusiness);
router.delete('/networking/businesses/:id/save', ...corporateAccess, networkingController.unsaveBusiness);

router.get('/networking/saved', ...corporateAccess, networkingController.listSaved);

router.post(
  '/networking/communities',
  ...corporateAccess,
  handleMulterUpload(uploadCommunityImage, 'Community image must be 5MB or smaller.'),
  communitiesController.createCommunity
);
router.get('/networking/communities', ...corporateAccess, communitiesController.listCommunities);
router.get('/networking/communities/:id', ...corporateAccess, communitiesController.getCommunity);
router.get('/networking/communities/:id/members', ...corporateAccess, communitiesController.listMembers);
router.get(
  '/networking/communities/:id/member-candidates',
  ...corporateAccess,
  communitiesController.listMemberCandidates
);
router.post('/networking/communities/:id/members', ...corporateAccess, communitiesController.addMembers);
router.post('/networking/communities/:id/admins', ...corporateAccess, communitiesController.addAdmins);
router.delete(
  '/networking/communities/:id/members/:corporateId',
  ...corporateAccess,
  communitiesController.removeMember
);
router.get('/networking/communities/:id/posts', ...corporateAccess, communitiesController.listPosts);
router.post('/networking/communities/:id/read', ...corporateAccess, communitiesController.markRead);
router.post(
  '/networking/communities/:id/posts',
  ...corporateAccess,
  handleMulterUpload(uploadCommunityAttachment, 'Attachment must be 20MB or smaller.'),
  communitiesController.createPost
);
router.delete(
  '/networking/communities/:id/posts/:postId',
  ...corporateAccess,
  communitiesController.deletePost
);

module.exports = router;