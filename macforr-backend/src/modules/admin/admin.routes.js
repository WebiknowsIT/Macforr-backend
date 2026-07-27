const express = require('express');
const authController = require('../auth/auth.controller');
const authMiddleware = require('../../shared/middlewares/auth.middleware');
const roleMiddleware = require('../../shared/middlewares/role.middleware');
const dashboardController = require('./controllers/dashboardController');
const systemUsersController = require('./controllers/systemUsersController');
const corporatesController = require('./controllers/corporatesController');
const investorsController = require('./controllers/investorsController');
const sectorsController = require('./controllers/sectorsController');
const companiesController = require('./controllers/companiesController');
const companyPriceHistoryController = require('./controllers/companyPriceHistoryController');
const unlistedSharesController = require('./controllers/unlistedSharesController');
const insightsController = require('./controllers/insightsController');
const announcementsController = require('./controllers/announcementsController');
const servicesController = require('./controllers/servicesController');


const transactionsController = require('./controllers/transactionsController');

const router = express.Router();
const adminAccess = [authMiddleware, roleMiddleware('superadmin', 'admin', 'support_manager')];

router.post('/login', authController.adminLogin);
router.post('/refresh-token', authController.refreshToken);
router.get('/profile', ...adminAccess, authController.getProfile);
router.post('/logout', ...adminAccess, authController.logout);

router.get('/dashboard', ...adminAccess, dashboardController);

router.get('/system-users', ...adminAccess, systemUsersController.index);
router.get('/system-users/:id', ...adminAccess, systemUsersController.show);
router.post('/system-users', ...adminAccess, systemUsersController.store);
router.put('/system-users/:id', ...adminAccess, systemUsersController.update);
router.delete('/system-users/:id', ...adminAccess, systemUsersController.destroy);

router.get('/corporates', ...adminAccess, corporatesController.index);
router.get('/corporates/:id', ...adminAccess, corporatesController.show);

router.get('/investors', ...adminAccess, investorsController.index);
router.get('/investors/:id', ...adminAccess, investorsController.show);

router.get('/sectors/options', ...adminAccess, sectorsController.options);
router.get('/sectors', ...adminAccess, sectorsController.index);
router.get('/sectors/:id', ...adminAccess, sectorsController.show);
router.post('/sectors', ...adminAccess, sectorsController.store);
router.put('/sectors/:id', ...adminAccess, sectorsController.update);
router.delete('/sectors/:id', ...adminAccess, sectorsController.destroy);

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

router.get('/announcements', ...adminAccess, announcementsController.index);
router.get('/announcements/:id', ...adminAccess, announcementsController.show);
router.post('/announcements', ...adminAccess, announcementsController.store);
router.put('/announcements/:id', ...adminAccess, announcementsController.update);
router.delete('/announcements/:id', ...adminAccess, announcementsController.destroy);

router.get('/services', ...adminAccess, servicesController.index);
router.put('/services/:id', ...adminAccess, servicesController.update);

router.get('/transactions', ...adminAccess, transactionsController.index);
router.get('/transactions/:id', ...adminAccess, transactionsController.show);

module.exports = router;
