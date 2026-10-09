const asyncHandler = require('../../shared/utils/asyncHandler');
const paymentsService = require('../../shared/services/payments.service');

const razorpayWebhook = asyncHandler(async (req, res) => {
  const data = await paymentsService.handleWebhook({
    rawBody: req.rawBody,
    signature: req.get('x-razorpay-signature'),
  });

  res.json({
    success: true,
    message: 'Webhook processed',
    data,
  });
});

module.exports = {
  razorpayWebhook,
};
