const express = require('express');
const adminRoutes = require('../modules/admin/admin.routes');
const investorRoutes = require('../modules/investor/investor.routes');
const corporateRoutes = require('../modules/corporate/corporate.routes');

const router = express.Router();

router.use('/admin', adminRoutes);
router.use('/investor', investorRoutes);
router.use('/corporate', corporateRoutes);

module.exports = router;
