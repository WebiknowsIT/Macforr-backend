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

function pickUploadedFile(files, field) {
  if (!files) return null;
  if (Array.isArray(files[field])) return files[field][0] || null;
  return files[field] || null;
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
    message: 'M-PIN set. Continue with your company details.',
    data,
  });
});

function companyStepMessage(data) {
  if (data.accessToken) return 'Signup completed successfully';
  if (data.companyNameRequired) return 'We could not find the company name. Please enter it.';
  if (data.nextStep === 'company_branding') return 'Add your company branding to continue.';
  if (data.nextStep === 'company_information') return 'Add your company information to continue.';
  return data.message || 'Saved successfully';
}

const submitCompany = asyncHandler(async (req, res) => {
  const data = await signupService.submitCompany({
    userId: req.signupUserId,
    payload: req.body || {},
    context: buildRequestContext(req),
  });

  res.json({ success: true, message: companyStepMessage(data), data });
});

const saveSignupBranding = asyncHandler(async (req, res) => {
  const data = await signupService.saveSignupBranding({
    userId: req.signupUserId,
    payload: req.body || {},
    files: {
      logo: pickUploadedFile(req.files, 'logo'),
      cover: pickUploadedFile(req.files, 'cover'),
    },
    req,
    context: buildRequestContext(req),
  });

  res.json({ success: true, message: companyStepMessage(data), data });
});

const saveSignupInformation = asyncHandler(async (req, res) => {
  const data = await signupService.saveSignupInformation({
    userId: req.signupUserId,
    payload: req.body || {},
    req,
    context: buildRequestContext(req),
  });

  res.json({ success: true, message: companyStepMessage(data), data });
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
  submitCompany,
  saveSignupBranding,
  saveSignupInformation,
  getSignupStatus,
};
