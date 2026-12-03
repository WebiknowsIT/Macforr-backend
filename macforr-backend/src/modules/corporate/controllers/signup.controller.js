const AppError = require('../../../shared/errors/AppError');
const asyncHandler = require('../../../shared/utils/asyncHandler');
const signupService = require('../services/signup.service');

function buildRequestContext(req) {
  return {
    ipAddress: req.ip,
    userAgent: req.get('user-agent') || null,
    deviceId: req.get('x-device-id') || null,
    deviceName: req.get('x-device-name') || null,
    platform: req.get('x-platform') || null,
  };
}


const submitGst = asyncHandler(async (req, res) => {
  const gstin = req.body?.gstin || req.body?.gst || req.body?.idNumber;
  if (!gstin) {
    throw new AppError('gstin is required', 400);
  }

  const data = await signupService.submitGst({
    gstin,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: data.resumed
      ? 'Signup resumed. Continue from the next step.'
      : 'GSTIN saved. Continue with email verification.',
    data,
  });
});

const submitPhone = asyncHandler(async (req, res) => {
  const { phone, isdCode } = req.body;

  if (!phone || !isdCode) {
    throw new AppError('phone and isdCode are required', 400);
  }

  const data = await signupService.submitPhone({
    userId: req.signupUserId,
    phone,
    isdCode,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: data.skipMobileOtp
      ? 'Phone saved. Continue with M-PIN.'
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
  const { mpin, confirmMpin } = req.body;

  if (!mpin || !confirmMpin) {
    throw new AppError('mpin and confirmMpin are required', 400);
  }

  const data = await signupService.setMpin({
    userId: req.signupUserId,
    mpin,
    confirmMpin,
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
  submitGst,
  submitPhone,
  verifyPhoneOtp,
  resendOtp,
  submitEmail,
  verifyEmailOtp,
  setMpin,
  getSignupStatus,
};
