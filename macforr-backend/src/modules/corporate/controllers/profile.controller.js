const asyncHandler = require('../../../shared/utils/asyncHandler');
const AppError = require('../../../shared/errors/AppError');
const profileService = require('../services/profile.service');
const contactChangeService = require('../services/contactChange.service');

function requestContext(req) {
  return {
    ipAddress: req.ip,
    userAgent: req.get('user-agent'),
  };
}

const getManage = asyncHandler(async (req, res) => {
  const data = await profileService.getManageProfile({ userId: req.user.id });

  res.json({
    success: true,
    message: 'Profile manage fetched successfully',
    data,
  });
});

const getPersonal = asyncHandler(async (req, res) => {
  const data = await profileService.getPersonal({ userId: req.user.id });

  res.json({
    success: true,
    message: 'Personal profile fetched successfully',
    data,
  });
});

const updatePersonal = asyncHandler(async (req, res) => {
  const data = await profileService.updatePersonal({
    userId: req.user.id,
    payload: req.body || {},
    context: requestContext(req),
  });

  res.json({
    success: true,
    message: 'Personal profile updated successfully',
    data,
  });
});

const getCompany = asyncHandler(async (req, res) => {
  const data = await profileService.getCompany({ userId: req.user.id });

  res.json({
    success: true,
    message: 'Company profile fetched successfully',
    data,
  });
});

const updateCompany = asyncHandler(async (req, res) => {
  const data = await profileService.updateCompany({
    userId: req.user.id,
    payload: req.body || {},
    context: requestContext(req),
  });

  res.json({
    success: true,
    message: 'Company profile updated successfully',
    data,
  });
});

const getPortfolio = asyncHandler(async (req, res) => {
  const data = await profileService.getPortfolio({ userId: req.user.id });

  res.json({
    success: true,
    message: 'Portfolio fetched successfully',
    data,
  });
});

const getAssets = asyncHandler(async (req, res) => {
  const data = await profileService.getAssets({ userId: req.user.id });

  res.json({
    success: true,
    message: 'Corporate assets fetched successfully',
    data,
  });
});

const getDocuments = asyncHandler(async (req, res) => {
  const data = await profileService.getDocuments({ userId: req.user.id });

  res.json({
    success: true,
    message: 'Documents fetched successfully',
    data,
  });
});

const uploadDocument = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('PDF file is required (field: file)', 400);
  }

  const data = await profileService.uploadDocument({
    userId: req.user.id,
    payload: req.body || {},
    file: req.file,
    req,
    context: requestContext(req),
  });

  res.status(201).json({
    success: true,
    message: 'Document uploaded successfully',
    data,
  });
});

const getContacts = asyncHandler(async (req, res) => {
  const data = await contactChangeService.getContacts({ userId: req.user.id });

  res.json({
    success: true,
    message: 'Contact details fetched successfully',
    data,
  });
});

const requestContactChangeOtp = asyncHandler(async (req, res) => {
  const data = await contactChangeService.requestChangeOtp({
    userId: req.user.id,
    payload: req.body || {},
    context: requestContext(req),
  });

  res.json({
    success: true,
    message: data.otpSentVia === 'sms' ? 'OTP sent to your mobile number' : 'OTP sent to your email',
    data,
  });
});

const verifyContactChangeOtp = asyncHandler(async (req, res) => {
  const data = await contactChangeService.verifyChangeOtp({
    userId: req.user.id,
    payload: req.body || {},
    context: requestContext(req),
  });

  res.json({
    success: true,
    message: 'Contact details updated successfully',
    data,
  });
});

module.exports = {
  getManage,
  getContacts,
  requestContactChangeOtp,
  verifyContactChangeOtp,
  getPersonal,
  updatePersonal,
  getCompany,
  updateCompany,
  getPortfolio,
  getAssets,
  getDocuments,
  uploadDocument,
};
