const AppError = require('../../../shared/errors/AppError');
const asyncHandler = require('../../../shared/utils/asyncHandler');
const kycService = require('../services/kyc.service');

function buildRequestContext(req) {
  return {
    ipAddress: req.ip,
    userAgent: req.get('user-agent') || null,
    deviceName: req.get('x-device-name') || null,
  };
}

const getStatus = asyncHandler(async (req, res) => {
  const data = await kycService.getStatus({ userId: req.user.id, req });

  res.json({
    success: true,
    message: 'KYC status fetched successfully',
    data,
  });
});

const listMasters = asyncHandler(async (req, res) => {
  const data = await kycService.listMasters();

  res.json({
    success: true,
    message: 'KYC masters fetched successfully',
    data,
  });
});

const initializeDigilocker = asyncHandler(async (req, res) => {
  const redirectUrl = req.body.redirectUrl || req.body.redirect_url;
  const skipMainScreen = req.body.skipMainScreen ?? req.body.skip_main_screen;

  const data = await kycService.initializeDigilocker({
    userId: req.user.id,
    redirectUrl,
    skipMainScreen,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Digilocker initialized successfully',
    data,
  });
});

const completeDigilocker = asyncHandler(async (req, res) => {
  const clientId = req.body.clientId || req.body.client_id;

  const data = await kycService.completeDigilocker({
    userId: req.user.id,
    clientId,
    context: buildRequestContext(req),
    req,
  });

  res.json({
    success: true,
    message: 'Aadhaar verified successfully',
    data,
  });
});

const digilockerWebhook = asyncHandler(async (req, res) => {
  const clientId = req.body.client_id || req.body.clientId;
  const status = req.body.status;

  if (!clientId) {
    throw new AppError('client_id is required', 400);
  }

  const data = await kycService.handleDigilockerWebhook({
    clientId,
    status,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Webhook processed',
    data,
  });
});

const verifyBank = asyncHandler(async (req, res) => {
  const accountNumber = req.body.accountNumber || req.body.id_number || req.body.account_number;
  const ifsc = req.body.ifsc;

  if (!accountNumber || !ifsc) {
    throw new AppError('accountNumber and ifsc are required', 400);
  }

  const data = await kycService.verifyBank({
    userId: req.user.id,
    accountNumber,
    ifsc,
    context: buildRequestContext(req),
    req,
  });

  res.json({
    success: true,
    message: 'Bank account verified successfully',
    data,
  });
});

const uploadCoi = asyncHandler(async (req, res) => {
  const coiFile = req.files?.file?.[0] || null;
  const signatureFile = req.files?.signature?.[0] || null;

  const data = await kycService.uploadCoi({
    userId: req.user.id,
    file: coiFile,
    signatureFile,
    fullName: req.body.fullName || req.body.full_name,
    mobile: req.body.mobile || req.body.phone || req.body.mobileNumber,
    email: req.body.email || req.body.emailAddress,
    isSebiRegistered: req.body.isSebiRegistered ?? req.body.is_sebi_registered,
    req,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Company KYC documents saved successfully',
    data,
  });
});

const verifyDemat = asyncHandler(async (req, res) => {
  const dematAccountNumber =
    req.body.dematAccountNumber || req.body.demat_account_number;
  const confirmDematAccountNumber =
    req.body.confirmDematAccountNumber || req.body.confirm_demat_account_number;
  const consent = req.body.consent;
  const dob = req.body.dob;

  const data = await kycService.verifyDemat({
    userId: req.user.id,
    dematAccountNumber,
    confirmDematAccountNumber,
    consent,
    dob,
    file: req.file,
    req,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Demat account verified successfully',
    data,
  });
});

const saveProfile = asyncHandler(async (req, res) => {
  const annualIncome = req.body.annualIncome || req.body.annual_income;
  const occupation = req.body.occupation;

  if (!annualIncome || !occupation) {
    throw new AppError('annualIncome and occupation are required', 400);
  }

  const data = await kycService.saveProfile({
    userId: req.user.id,
    annualIncome,
    occupation,
    context: buildRequestContext(req),
    req,
  });

  res.json({
    success: true,
    message: 'KYC completed successfully',
    data,
  });
});

module.exports = {
  getStatus,
  listMasters,
  initializeDigilocker,
  completeDigilocker,
  digilockerWebhook,
  uploadCoi,
  verifyBank,
  verifyDemat,
  saveProfile,
};
