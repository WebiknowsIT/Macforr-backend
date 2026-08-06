const express = require('express');
const path = require('path');
const adminRoutes = require('../modules/admin/admin.routes');
const investorRoutes = require('../modules/investor/investor.routes');
const corporateRoutes = require('../modules/corporate/corporate.routes');
const docsRoutes = require('../modules/docs/docs.routes');

const router = express.Router();

// Public Postman download aliases first (hosts that only proxy /api/investor|corporate to Express).
router.use('/docs', docsRoutes);
router.use('/investor/docs', docsRoutes);
router.use('/corporate/docs', docsRoutes);

router.use('/admin', adminRoutes);
router.use('/investor', investorRoutes);
router.use('/corporate', corporateRoutes);

module.exports = router;
