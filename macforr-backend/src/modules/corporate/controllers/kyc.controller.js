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
  const data = await kycService.getStatus({ userId: req.user.id });

  res.json({
    success: true,
    message: 'KYC status fetched successfully',
    data,
  });
});

const sendAadhaarOtp = asyncHandler(async (req, res) => {
  const { mobile } = req.body;

  if (!mobile) {
    throw new AppError('mobile is required', 400);
  }

  const data = await kycService.sendAadhaarOtp({
    userId: req.user.id,
    mobile,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'OTP sent to Aadhaar-linked mobile number',
    data,
  });
});

const verifyAadhaarOtp = asyncHandler(async (req, res) => {
  const { aadhaar, otp } = req.body;

  if (!aadhaar || !otp) {
    throw new AppError('aadhaar and otp are required', 400);
  }

  const data = await kycService.verifyAadhaarOtp({
    userId: req.user.id,
    aadhaar,
    otp,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Aadhaar verified successfully',
    data,
  });
});

const verifyPan = asyncHandler(async (req, res) => {
  const { pan } = req.body;

  if (!pan) {
    throw new AppError('pan is required', 400);
  }

  const data = await kycService.verifyPan({
    userId: req.user.id,
    pan,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'PAN verified successfully',
    data,
  });
});

const listDirectors = asyncHandler(async (req, res) => {
  const data = await kycService.listDirectors({ userId: req.user.id });

  res.json({
    success: true,
    message: 'Directors fetched successfully',
    data,
  });
});

const addDirector = asyncHandler(async (req, res) => {
  const data = await kycService.addDirector({
    userId: req.user.id,
    payload: req.body,
    context: buildRequestContext(req),
  });

  res.status(201).json({
    success: true,
    message: 'Director added successfully',
    data,
  });
});

const updateDirector = asyncHandler(async (req, res) => {
  const data = await kycService.updateDirector({
    userId: req.user.id,
    directorId: req.params.id,
    payload: req.body,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Director updated successfully',
    data,
  });
});

const deleteDirector = asyncHandler(async (req, res) => {
  const data = await kycService.deleteDirector({
    userId: req.user.id,
    directorId: req.params.id,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Director removed successfully',
    data,
  });
});

const uploadDocument = asyncHandler(async (req, res) => {
  const data = await kycService.uploadDocument({
    userId: req.user.id,
    payload: req.body,
    context: buildRequestContext(req),
  });

  res.status(201).json({
    success: true,
    message: 'Document uploaded successfully',
    data,
  });
});

const saveAuthorizedPerson = asyncHandler(async (req, res) => {
  const data = await kycService.saveAuthorizedPerson({
    userId: req.user.id,
    payload: req.body,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Authorized person details saved successfully',
    data,
  });
});

const saveBankDetails = asyncHandler(async (req, res) => {
  const data = await kycService.saveBankDetails({
    userId: req.user.id,
    payload: req.body,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Bank details saved successfully',
    data,
  });
});

const saveDematDetails = asyncHandler(async (req, res) => {
  const data = await kycService.saveDematDetails({
    userId: req.user.id,
    payload: req.body,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Demat details saved successfully',
    data,
  });
});

const submitKyc = asyncHandler(async (req, res) => {
  const data = await kycService.submitKyc({
    userId: req.user.id,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'KYC submitted successfully',
    data,
  });
});

module.exports = {
  getStatus,
  sendAadhaarOtp,
  verifyAadhaarOtp,
  verifyPan,
  listDirectors,
  addDirector,
  updateDirector,
  deleteDirector,
  uploadDocument,
  saveAuthorizedPerson,
  saveBankDetails,
  saveDematDetails,
  submitKyc,
};
