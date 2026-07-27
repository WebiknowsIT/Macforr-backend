const AppError = require('../../../shared/errors/AppError');
const asyncHandler = require('../../../shared/utils/asyncHandler');
const signupService = require('../services/signup.service');

function buildRequestContext(req) {
  return {
    ipAddress: req.ip,
    userAgent: req.get('user-agent') || null,
    deviceName: req.get('x-device-name') || null,
  };
}

const submitPhone = asyncHandler(async (req, res) => {
  const { phone, isdCode } = req.body;

  if (!phone || !isdCode) {
    throw new AppError('phone and isdCode are required', 400);
  }

  const data = await signupService.submitPhone({
    phone,
    isdCode,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: data.skipMobileOtp
      ? 'Phone saved. Continue with email verification.'
      : 'OTP sent to your mobile number',
    data,
  });
});

const verifyPhoneOtp = asyncHandler(async (req, res) => {
  const { otp } = req.body;

  if (!otp) {
    throw new AppError('otp is required', 400);
  }

  const data = await signupService.verifyPhoneOtp({
    userId: req.signupUserId,
    otp,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Phone verified successfully',
    data,
  });
});

const submitEmail = asyncHandler(async (req, res) => {
  const { email } = req.body;

  if (!email) {
    throw new AppError('email is required', 400);
  }

  const data = await signupService.submitEmail({
    userId: req.signupUserId,
    email,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'OTP sent to your email',
    data,
  });
});

const verifyEmailOtp = asyncHandler(async (req, res) => {
  const { otp } = req.body;

  if (!otp) {
    throw new AppError('otp is required', 400);
  }

  const data = await signupService.verifyEmailOtp({
    userId: req.signupUserId,
    otp,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Email verified successfully',
    data,
  });
});

const setMpin = asyncHandler(async (req, res) => {
  const {
    mpin,
    confirmMpin,
    name,
    companyName,
    registrationNumber,
    companyType,
    address,
  } = req.body;

  if (!mpin || !confirmMpin) {
    throw new AppError('mpin and confirmMpin are required', 400);
  }

  if (!name || !companyName) {
    throw new AppError('name and companyName are required', 400);
  }

  const data = await signupService.setMpin({
    userId: req.signupUserId,
    mpin,
    confirmMpin,
    name,
    companyName,
    registrationNumber,
    companyType,
    address,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Signup completed successfully',
    data,
  });
});

const completeProfile = asyncHandler(async (req, res) => {
  const { name, companyName, registrationNumber, companyType, address } = req.body;

  if (!name || !companyName) {
    throw new AppError('name and companyName are required', 400);
  }

  const data = await signupService.completeProfile({
    userId: req.signupUserId,
    name,
    companyName,
    registrationNumber,
    companyType,
    address,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Signup completed successfully',
    data,
  });
});

const getSignupStatus = asyncHandler(async (req, res) => {
  const data = await signupService.getSignupStatus({
    userId: req.signupUserId,
  });

  res.json({
    success: true,
    message: 'Signup status fetched successfully',
    data,
  });
});

module.exports = {
  submitPhone,
  verifyPhoneOtp,
  submitEmail,
  verifyEmailOtp,
  setMpin,
  completeProfile,
  getSignupStatus,
};
