const transactionsService = require('../services/transactions.service');
const asyncHandler = require('../../../shared/utils/asyncHandler');
const AppError = require('../../../shared/errors/AppError');

function parseId(value, label) {
  const id = Number(value);
  if (!id) {
    throw new AppError(`Valid ${label} is required`, 400);
  }
  return id;
}

const index = asyncHandler(async (req, res) => {
  const data = await transactionsService.listInvestorTransactions({
    userId: req.user.id,
    query: req.query,
  });

  res.json({
    success: true,
    message: 'Transactions fetched successfully',
    data,
  });
});

const show = asyncHandler(async (req, res) => {
  const data = await transactionsService.getInvestorTransactionById({
    userId: req.user.id,
    transactionId: parseId(req.params.id, 'transaction id'),
  });

  res.json({
    success: true,
    message: 'Transaction details fetched successfully',
    data,
  });
});

const initiate = asyncHandler(async (req, res) => {
  const data = await transactionsService.initiateTransaction({
    userId: req.user.id,
    payload: req.body,
  });

  res.status(201).json({
    success: true,
    message: 'Purchase request submitted and is pending admin approval',
    data,
  });
});

const updateStatus = asyncHandler(async (req, res) => {
  const data = await transactionsService.updateInvestorTransactionStatus({
    userId: req.user.id,
    transactionId: parseId(req.params.id, 'transaction id'),
    payload: req.body,
  });

  res.json({
    success: true,
    message: 'Transaction status updated successfully',
    data,
  });
});

module.exports = {
  index,
  show,
  initiate,
  updateStatus,
};
