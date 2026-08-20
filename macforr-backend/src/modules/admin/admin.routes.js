const express = require('express');
const authController = require('../auth/auth.controller');
const authMiddleware = require('../../shared/middlewares/auth.middleware');
const roleMiddleware = require('../../shared/middlewares/role.middleware');
const dashboardController = require('./controllers/dashboardController');
const systemUsersController = require('./controllers/systemUsersController');
const corporatesController = require('./controllers/corporatesController');
const investorsController = require('./controllers/investorsController');
const sectorsController = require('./controllers/sectorsController');
const industriesController = require('./controllers/industriesController');
const subCategoriesController = require('./controllers/subCategoriesController');
const businessTypesController = require('./controllers/businessTypesController');
const coveragesController = require('./controllers/coveragesController');
const companiesController = require('./controllers/companiesController');
const companyPriceHistoryController = require('./controllers/companyPriceHistoryController');
const unlistedSharesController = require('./controllers/unlistedSharesController');
const insightsController = require('./controllers/insightsController');
const reelsController = require('./controllers/reelsController');
const transactionsController = require('./controllers/transactionsController');
const loansController = require('./controllers/loansController');
const {
  uploadCorporateCardImage,
  uploadCorporateProfileDocumentPdf,
  uploadLoanLogoImage,
  uploadCorporateLogoImage,
  uploadInvestorLogoImage,
} = require('../../shared/middlewares/upload.middleware');
const corporateCardsController = require('./controllers/corporateCardsController');

const router = express.Router();
const adminAccess = [authMiddleware, roleMiddleware('superadmin', 'admin', 'support_manager')];

router.post('/login', authController.adminLogin);
router.post('/refresh-token', authController.refreshToken);
router.get('/profile', ...adminAccess, authController.getProfile);
router.post('/change-password', ...adminAccess, authController.changePassword);
router.post('/logout', ...adminAccess, authController.logout);

router.get('/dashboard', ...adminAccess, dashboardController);

router.get('/system-users', ...adminAccess, systemUsersController.index);
router.get('/system-users/:id', ...adminAccess, systemUsersController.show);
router.post('/system-users', ...adminAccess, systemUsersController.store);
router.put('/system-users/:id', ...adminAccess, systemUsersController.update);
router.delete('/system-users/:id', ...adminAccess, systemUsersController.destroy);

router.get('/corporates/options', ...adminAccess, corporatesController.options);
router.get('/corporates', ...adminAccess, corporatesController.index);
router.post(
  '/corporates/upload',
  ...adminAccess,
  (req, res, next) => {
    uploadCorporateLogoImage(req, res, (error) => {
      if (error) {
        if (error.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({
            success: false,
            message: 'Corporate logo must be 2MB or smaller.',
          });
        }
        return res.status(error.statusCode || 400).json({
          success: false,
          message: error.message || 'Unable to upload corporate logo.',
        });
      }
      return next();
    });
  },
  corporatesController.uploadLogo
);
router.get('/corporates/:id', ...adminAccess, corporatesController.show);
router.put('/corporates/:id', ...adminAccess, corporatesController.update);
router.post(
  '/corporates/:id/documents',
  ...adminAccess,
  uploadCorporateProfileDocumentPdf,
  corporatesController.uploadDocument
);
router.delete(
  '/corporates/:id/documents/:documentId',
  ...adminAccess,
  corporatesController.destroyDocument
);

router.get('/investors', ...adminAccess, investorsController.index);
router.post(
  '/investors/upload',
  ...adminAccess,
  (req, res, next) => {
    uploadInvestorLogoImage(req, res, (error) => {
      if (error) {
        if (error.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({
            success: false,
            message: 'Investor logo must be 2MB or smaller.',
          });
        }
        return res.status(error.statusCode || 400).json({
          success: false,
          message: error.message || 'Unable to upload investor logo.',
        });
      }
      return next();
    });
  },
  investorsController.uploadLogo
);
router.get('/investors/:id', ...adminAccess, investorsController.show);
router.put('/investors/:id', ...adminAccess, investorsController.update);

router.get('/sectors/options', ...adminAccess, sectorsController.options);
router.get('/sectors', ...adminAccess, sectorsController.index);
router.get('/sectors/:id', ...adminAccess, sectorsController.show);
router.post('/sectors', ...adminAccess, sectorsController.store);
router.put('/sectors/:id', ...adminAccess, sectorsController.update);
router.delete('/sectors/:id', ...adminAccess, sectorsController.destroy);

router.get('/industries/options', ...adminAccess, industriesController.options);
router.get('/industries', ...adminAccess, industriesController.index);
router.get('/industries/:id', ...adminAccess, industriesController.show);
router.post('/industries', ...adminAccess, industriesController.store);
router.put('/industries/:id', ...adminAccess, industriesController.update);
router.delete('/industries/:id', ...adminAccess, industriesController.destroy);

router.get('/sub-categories/options', ...adminAccess, subCategoriesController.options);
router.get('/sub-categories', ...adminAccess, subCategoriesController.index);
router.get('/sub-categories/:id', ...adminAccess, subCategoriesController.show);
router.post('/sub-categories', ...adminAccess, subCategoriesController.store);
router.put('/sub-categories/:id', ...adminAccess, subCategoriesController.update);
router.delete('/sub-categories/:id', ...adminAccess, subCategoriesController.destroy);

router.get('/business-types/options', ...adminAccess, businessTypesController.options);
router.get('/business-types', ...adminAccess, businessTypesController.index);
router.get('/business-types/:id', ...adminAccess, businessTypesController.show);
router.post('/business-types', ...adminAccess, businessTypesController.store);
router.put('/business-types/:id', ...adminAccess, businessTypesController.update);
router.delete('/business-types/:id', ...adminAccess, businessTypesController.destroy);

router.get('/coverages/options', ...adminAccess, coveragesController.options);
router.get('/coverages', ...adminAccess, coveragesController.index);
router.get('/coverages/:id', ...adminAccess, coveragesController.show);
router.post('/coverages', ...adminAccess, coveragesController.store);
router.put('/coverages/:id', ...adminAccess, coveragesController.update);
router.delete('/coverages/:id', ...adminAccess, coveragesController.destroy);

router.get('/companies/options', ...adminAccess, companiesController.options);
router.get('/companies', ...adminAccess, companiesController.index);
router.get('/companies/:id', ...adminAccess, companiesController.show);
router.post('/companies', ...adminAccess, companiesController.store);
router.put('/companies/:id', ...adminAccess, companiesController.update);
router.delete('/companies/:id', ...adminAccess, companiesController.destroy);
router.get(
  '/companies/:id/price-history',
  ...adminAccess,
  companyPriceHistoryController.index
);
router.put(
  '/companies/:id/price-history',
  ...adminAccess,
  companyPriceHistoryController.upsert
);

router.get('/unlisted-shares', ...adminAccess, unlistedSharesController.index);
router.get('/unlisted-shares/:id', ...adminAccess, unlistedSharesController.show);
router.post('/unlisted-shares', ...adminAccess, unlistedSharesController.store);
router.put('/unlisted-shares/:id', ...adminAccess, unlistedSharesController.update);
router.delete('/unlisted-shares/:id', ...adminAccess, unlistedSharesController.destroy);

router.get('/insights', ...adminAccess, insightsController.index);
router.get('/insights/:id', ...adminAccess, insightsController.show);
router.post('/insights', ...adminAccess, insightsController.store);
router.put('/insights/:id', ...adminAccess, insightsController.update);
router.delete('/insights/:id', ...adminAccess, insightsController.destroy);

router.get('/reels', ...adminAccess, reelsController.index);
router.get('/reels/:id', ...adminAccess, reelsController.show);
router.post('/reels', ...adminAccess, reelsController.store);
router.put('/reels/:id', ...adminAccess, reelsController.update);
router.delete('/reels/:id', ...adminAccess, reelsController.destroy);

router.get('/transactions', ...adminAccess, transactionsController.index);
router.get('/transactions/:id', ...adminAccess, transactionsController.show);

router.get('/loans', ...adminAccess, loansController.index);
router.post(
  '/loans/upload',
  ...adminAccess,
  (req, res, next) => {
    uploadLoanLogoImage(req, res, (error) => {
      if (error) {
        if (error.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({
            success: false,
            message: 'Loan logo must be 2MB or smaller.',
          });
        }
        return res.status(error.statusCode || 400).json({
          success: false,
          message: error.message || 'Unable to upload loan logo.',
        });
      }
      return next();
    });
  },
  loansController.uploadImage
);
router.get('/loans/:id', ...adminAccess, loansController.show);
router.post('/loans', ...adminAccess, loansController.store);
router.put('/loans/:id', ...adminAccess, loansController.update);
router.delete('/loans/:id', ...adminAccess, loansController.destroy);

router.get('/loan-applications', ...adminAccess, loansController.listApplications);
router.get('/loan-applications/:id', ...adminAccess, loansController.showApplication);
router.put('/loan-applications/:id/status', ...adminAccess, loansController.updateApplicationStatus);

router.get('/corporate-cards/options', ...adminAccess, corporateCardsController.options);
router.get('/corporate-cards', ...adminAccess, corporateCardsController.index);
router.post(
  '/corporate-cards/upload',
  ...adminAccess,
  (req, res, next) => {
    uploadCorporateCardImage(req, res, (error) => {
      if (error) {
        if (error.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({
            success: false,
            message: 'Image must be 5MB or smaller.',
          });
        }
        return res.status(error.statusCode || 400).json({
          success: false,
          message: error.message || 'Unable to upload image.',
        });
      }
      return next();
    });
  },
  corporateCardsController.uploadImage
);
router.get('/corporate-cards/:id/applications', ...adminAccess, corporateCardsController.listCardApplications);
router.get('/corporate-cards/:id', ...adminAccess, corporateCardsController.show);
router.post('/corporate-cards', ...adminAccess, corporateCardsController.store);
router.put('/corporate-cards/:id', ...adminAccess, corporateCardsController.update);
router.delete('/corporate-cards/:id', ...adminAccess, corporateCardsController.destroy);

router.get('/corporate-card-applications', ...adminAccess, corporateCardsController.listApplications);
router.get('/corporate-card-applications/:id', ...adminAccess, corporateCardsController.showApplication);
router.put('/corporate-card-applications/:id/review', ...adminAccess, corporateCardsController.reviewApplication);

module.exports = router;
