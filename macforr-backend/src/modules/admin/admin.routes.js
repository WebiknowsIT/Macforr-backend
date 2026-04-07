const express = require('express');
const authController = require('../auth/auth.controller');
const authMiddleware = require('../../shared/middlewares/auth.middleware');
const roleMiddleware = require('../../shared/middlewares/role.middleware');
const dashboardController = require('./controllers/dashboardController');
const systemUsersController = require('./controllers/systemUsersController');
const corporatesController = require('./controllers/corporatesController');
const investorsController = require('./controllers/investorsController');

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

module.exports = router;
