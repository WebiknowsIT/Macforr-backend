const express = require('express');
const paymentsController = require('./payments.controller');

const router = express.Router();

router.post('/razorpay/webhook', paymentsController.razorpayWebhook);

module.exports = router;
