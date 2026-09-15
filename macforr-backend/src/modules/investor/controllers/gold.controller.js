const goldService = require('../services/gold.service');
const asyncHandler = require('../../../shared/utils/asyncHandler');
const AppError = require('../../../shared/errors/AppError');

function parseId(value, label) {
  const id = Number(value);
  if (!id) {
    throw new AppError(`Valid ${label} is required`, 400);
  }
  return id;
}

const register = asyncHandler(async (req, res) => {
  const data = await goldService.register({
    userId: req.user.id,
    payload: req.body || {},
  });

  res.status(data.alreadyRegistered ? 200 : 201).json({
    success: true,
    message: data.alreadyRegistered
      ? 'SafeGold wallet already registered'
      : 'SafeGold wallet registered successfully',
    data,
  });
});

const wallet = asyncHandler(async (req, res) => {
  const data = await goldService.getWallet({ userId: req.user.id });
  res.json({
    success: true,
    message: 'Gold wallet fetched successfully',
    data,
  });
});

const transactions = asyncHandler(async (req, res) => {
  const data = await goldService.listTransactions({ userId: req.user.id });
  res.json({
    success: true,
    message: 'Gold transactions fetched successfully',
    data,
  });
});

const buyPrice = asyncHandler(async (req, res) => {
  const data = await goldService.getBuyPrice();
  res.json({
    success: true,
    message: 'Buy price fetched successfully',
    data,
  });
});

const buyVerify = asyncHandler(async (req, res) => {
  const data = await goldService.buyVerify({
    userId: req.user.id,
    payload: req.body || {},
  });
  res.status(201).json({
    success: true,
    message: 'Buy order verified successfully',
    data,
  });
});

const buyConfirm = asyncHandler(async (req, res) => {
  const data = await goldService.buyConfirm({
    userId: req.user.id,
    payload: req.body || {},
  });
  res.json({
    success: true,
    message: 'Buy order confirmed successfully',
    data,
  });
});

const buyStatus = asyncHandler(async (req, res) => {
  const data = await goldService.buyStatus({
    userId: req.user.id,
    txId: parseId(req.params.txId, 'txId'),
  });
  res.json({
    success: true,
    message: 'Buy order status fetched successfully',
    data,
  });
});

const invoice = asyncHandler(async (req, res) => {
  const data = await goldService.getInvoice({
    userId: req.user.id,
    txId: parseId(req.params.txId, 'txId'),
  });
  res.json({
    success: true,
    message: 'Invoice fetched successfully',
    data,
  });
});

const sellPrice = asyncHandler(async (req, res) => {
  const data = await goldService.getSellPrice();
  res.json({
    success: true,
    message: 'Sell price fetched successfully',
    data,
  });
});

const sellVerify = asyncHandler(async (req, res) => {
  const data = await goldService.sellVerify({
    userId: req.user.id,
    payload: req.body || {},
  });
  res.status(201).json({
    success: true,
    message: 'Sell order verified successfully',
    data,
  });
});

const sellConfirm = asyncHandler(async (req, res) => {
  const data = await goldService.sellConfirm({
    userId: req.user.id,
    payload: req.body || {},
  });
  res.json({
    success: true,
    message: 'Sell order confirmed successfully',
    data,
  });
});

const sellStatus = asyncHandler(async (req, res) => {
  const data = await goldService.sellStatus({
    userId: req.user.id,
    txId: parseId(req.params.txId, 'txId'),
  });
  res.json({
    success: true,
    message: 'Sell order status fetched successfully',
    data,
  });
});

module.exports = {
  register,
  wallet,
  transactions,
  buyPrice,
  buyVerify,
  buyConfirm,
  buyStatus,
  invoice,
  sellPrice,
  sellVerify,
  sellConfirm,
  sellStatus,
};
