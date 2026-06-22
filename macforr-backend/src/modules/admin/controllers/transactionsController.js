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

module.exports = {
  index,
  show,
};
