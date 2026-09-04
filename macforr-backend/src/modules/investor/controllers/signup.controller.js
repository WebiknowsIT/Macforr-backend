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

const resendOtp = asyncHandler(async (req, res) => {
  const data = await signupService.resendOtp({
    userId: req.signupUserId,
    channel: req.body.channel || req.body.type,
    context: buildRequestContext(req),
  });

  const channel = data.channel || 'phone';
  res.json({
    success: true,
    message:
      channel === 'email'
        ? 'OTP resent to your email'
        : 'OTP resent to your mobile number',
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
  const { mpin, confirmMpin, name, fullName } = req.body;

  if (!mpin || !confirmMpin) {
    throw new AppError('mpin and confirmMpin are required', 400);
  }

  const data = await signupService.setMpin({
    userId: req.signupUserId,
    mpin,
    confirmMpin,
    name,
    fullName,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'M-PIN set successfully',
    data,
  });
});

const submitPan = asyncHandler(async (req, res) => {
  const { fullName, pan, dob } = req.body;

  if (!pan) {
    throw new AppError('pan is required', 400);
  }

  const data = await signupService.submitPan({
    userId: req.signupUserId,
    fullName,
    pan,
    dob,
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
  resendOtp,
  submitEmail,
  verifyEmailOtp,
  setMpin,
  submitPan,
  getSignupStatus,
};
