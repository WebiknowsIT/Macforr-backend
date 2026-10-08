const transactionsService = require('../services/transactionsService');
const { asyncHandler, parseId } = require('./shared');

const index = asyncHandler(async (req, res) => {
  const data = await transactionsService.listTransactions({ query: req.query });

  res.json({
    success: true,
    message: 'Transaction list fetched successfully',
    data,
  });
});

const show = asyncHandler(async (req, res) => {
  const data = await transactionsService.getTransactionById(
    parseId(req.params.id, 'transaction id')
  );

  res.json({
    success: true,
    message: 'Transaction details fetched successfully',
    data,
  });
});

function buildRequestContext(req) {
  return {
    ipAddress: req.ip,
    userAgent: req.get('user-agent') || null,
  };
}

const approve = asyncHandler(async (req, res) => {
  const data = await transactionsService.reviewPurchase({
    transactionId: parseId(req.params.id, 'transaction id'),
    decision: 'approve',
    remarks: req.body?.remarks,
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Purchase request approved. It will now appear in the investor portfolio.',
    data,
  });
});

const reject = asyncHandler(async (req, res) => {
  const data = await transactionsService.reviewPurchase({
    transactionId: parseId(req.params.id, 'transaction id'),
    decision: 'reject',
    remarks: req.body?.remarks,
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Purchase request rejected',
    data,
  });
});

module.exports = {
  index,
  show,
  approve,
  reject,
};
