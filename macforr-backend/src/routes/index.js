const express = require('express');
const adminRoutes = require('../modules/admin/admin.routes');
const investorRoutes = require('../modules/investor/investor.routes');
const corporateRoutes = require('../modules/corporate/corporate.routes');
const docsRoutes = require('../modules/docs/docs.routes');
const paymentsRoutes = require('../modules/payments/payments.routes');
const notificationsRoutes = require('../modules/notifications/notifications.routes');
const { UPLOAD_ROOT } = require('../shared/middlewares/upload.middleware');

const router = express.Router();

// When request reaches Express as /api/uploads/* (proxy keeps /api prefix)
router.use('/uploads', express.static(UPLOAD_ROOT));

// Public Postman download aliases first (hosts that only proxy /api/investor|corporate to Express).
router.use('/docs', docsRoutes);
router.use('/investor/docs', docsRoutes);
router.use('/corporate/docs', docsRoutes);

router.use('/payments', paymentsRoutes);
router.use('/investor/payments', paymentsRoutes);
router.use('/corporate/payments', paymentsRoutes);
router.use('/notifications', notificationsRoutes);
router.use('/investor/notifications', notificationsRoutes);
router.use('/corporate/notifications', notificationsRoutes);
router.use('/admin', adminRoutes);
router.use('/investor', investorRoutes);
router.use('/corporate', corporateRoutes);

module.exports = router;
