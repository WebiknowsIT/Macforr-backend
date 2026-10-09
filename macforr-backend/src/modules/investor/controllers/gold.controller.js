const goldService = require('../services/gold.service');
const goldSipService = require('../services/goldSip.service');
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

const overview = asyncHandler(async (req, res) => {
  const data = await goldSipService.getOverview();
  res.json({
    success: true,
    message: 'Digital gold overview fetched successfully',
    data,
  });
});

const priceHistory = asyncHandler(async (req, res) => {
  const data = await goldSipService.getPriceHistory({
    range: req.query.range || '1Y',
  });
  res.json({
    success: true,
    message: 'Gold price history fetched successfully',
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

const startGoldBuyPayment = asyncHandler(async (req, res) => {
  const data = await goldService.startGoldBuyPayment({
    userId: req.user.id,
    txId: parseId(req.params.txId, 'txId'),
    payload: req.body || {},
  });
  res.json({
    success: true,
    message: data.message || 'Payment order created',
    data,
  });
});

const verifyGoldBuyPayment = asyncHandler(async (req, res) => {
  const data = await goldService.verifyGoldBuyPayment({
    userId: req.user.id,
    txId: parseId(req.params.txId, 'txId'),
    payload: req.body || {},
  });
  res.json({
    success: true,
    message: data.message || 'Payment verified',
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

const createSip = asyncHandler(async (req, res) => {
  const data = await goldSipService.createSip({
    userId: req.user.id,
    payload: req.body || {},
  });
  const ok =
    !data.firstInstallment || data.firstInstallment.transactionSuccessful !== false;
  res.status(201).json({
    success: ok,
    message: data.message || 'SIP created successfully',
    data,
  });
});

const listSips = asyncHandler(async (req, res) => {
  const data = await goldSipService.listSips({
    userId: req.user.id,
    query: req.query,
  });
  res.json({
    success: true,
    message: 'SIPs fetched successfully',
    data,
  });
});

const getSip = asyncHandler(async (req, res) => {
  const data = await goldSipService.getSip({
    userId: req.user.id,
    sipId: parseId(req.params.id, 'sip id'),
  });
  res.json({
    success: true,
    message: 'SIP fetched successfully',
    data,
  });
});

const pauseSip = asyncHandler(async (req, res) => {
  const data = await goldSipService.pauseSip({
    userId: req.user.id,
    sipId: parseId(req.params.id, 'sip id'),
  });
  res.json({
    success: true,
    message: 'SIP paused successfully',
    data,
  });
});

const resumeSip = asyncHandler(async (req, res) => {
  const data = await goldSipService.resumeSip({
    userId: req.user.id,
    sipId: parseId(req.params.id, 'sip id'),
  });
  res.json({
    success: true,
    message: 'SIP resumed successfully',
    data,
  });
});

const cancelSip = asyncHandler(async (req, res) => {
  const data = await goldSipService.cancelSip({
    userId: req.user.id,
    sipId: parseId(req.params.id, 'sip id'),
  });
  res.json({
    success: true,
    message: 'SIP cancelled successfully',
    data,
  });
});

const listSipInstallments = asyncHandler(async (req, res) => {
  const data = await goldSipService.listInstallments({
    userId: req.user.id,
    sipId: parseId(req.params.id, 'sip id'),
  });
  res.json({
    success: true,
    message: 'SIP installments fetched successfully',
    data,
  });
});

const runSipInstallment = asyncHandler(async (req, res) => {
  const data = await goldSipService.runInstallment({
    userId: req.user.id,
    sipId: parseId(req.params.id, 'sip id'),
    payload: req.body || {},
  });
  res.status(data.transactionSuccessful ? 200 : 422).json({
    success: Boolean(data.transactionSuccessful),
    message: data.transactionSuccessful
      ? 'SIP installment successful'
      : 'SIP installment failed',
    data,
  });
});

module.exports = {
  register,
  wallet,
  transactions,
  overview,
  priceHistory,
  buyPrice,
  buyVerify,
  buyConfirm,
  startGoldBuyPayment,
  verifyGoldBuyPayment,
  buyStatus,
  invoice,
  sellPrice,
  sellVerify,
  sellConfirm,
  sellStatus,
  createSip,
  listSips,
  getSip,
  pauseSip,
  resumeSip,
  cancelSip,
  listSipInstallments,
  runSipInstallment,
};
