const AppError = require('../../../shared/errors/AppError');
const asyncHandler = require('../../../shared/utils/asyncHandler');
const authService = require('../../auth/auth.service');
const deviceVerificationService = require('../../auth/deviceVerification.service');

function buildRequestContext(req) {
  return {
    ipAddress: req.ip,
    userAgent: req.get('user-agent') || null,
    deviceId: req.get('x-device-id') || req.body?.deviceId || req.body?.device_id || null,
    deviceName: req.get('x-device-name') || req.body?.deviceName || req.body?.device_name || null,
    platform: req.get('x-platform') || req.body?.platform || null,
  };
}

const lookupGst = asyncHandler(async (req, res) => {
  const gstin = req.body?.gstin || req.body?.gst || req.body?.idNumber || req.body?.identifier;
  if (!gstin) {
    throw new AppError('gstin is required', 400);
  }

  const data = await authService.lookupCorporateGst({
    gstin,
    context: buildRequestContext(req),
  });

  const messages = {
    signup: 'GSTIN available for signup',
    login: 'GSTIN registered. Continue with M-PIN login.',
    activate: 'GSTIN registered. Activate with OTP and set M-PIN.',
  };

  res.json({
    success: true,
    message: messages[data.nextStep] || 'GSTIN checked',
    data,
  });
});

const checkUserExists = asyncHandler(async (req, res) => {
  const { identifier, email, phone, gstin } = req.body;
  const loginIdentifier = identifier || gstin || email || phone;

  if (!loginIdentifier) {
    throw new AppError('identifier (GSTIN, email or mobile) is required', 400);
  }

  const data = await authService.checkUserExists({
    identifier: loginIdentifier,
    gstin,
    role: 'corporate',
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: data.exists
      ? data.activationRequired
        ? 'User found. Account activation required.'
        : 'User found'
      : 'User not available',
    data,
  });
});

const requestAccountActivationOtp = asyncHandler(async (req, res) => {
  const email = req.body?.email || req.body?.identifier;
  const gstin = req.body?.gstin || req.body?.gst;
  if (!email && !gstin) {
    throw new AppError('gstin or email is required', 400);
  }

  const data = await authService.requestAccountActivationOtp({
    email,
    gstin,
    channel: req.body?.channel,
    role: 'corporate',
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: data.channel === 'mobile' ? 'OTP sent to your mobile number' : 'OTP sent to your email',
    data,
  });
});

const activateAccount = asyncHandler(async (req, res) => {
  const email = req.body?.email || req.body?.identifier;
  const gstin = req.body?.gstin || req.body?.gst;
  const { otp, mpin, confirmMpin } = req.body || {};

  const data = await authService.activateAccountWithOtp({
    email,
    gstin,
    otp,
    mpin,
    confirmMpin,
    role: 'corporate',
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Account activated. You are logged in.',
    data,
  });
});

const login = asyncHandler(async (req, res) => {
  const { identifier, email, phone, gstin, mpin, fingerprint } = req.body;
  const loginIdentifier = identifier || gstin || email || phone;
  const isFingerprint = fingerprint === true || fingerprint === 'true' || fingerprint === 1 || fingerprint === '1';

  if (!loginIdentifier) {
    throw new AppError('identifier (GSTIN, email or mobile) is required', 400);
  }

  if (!isFingerprint && !mpin) {
    throw new AppError('identifier (GSTIN, email or mobile) and mpin are required (or fingerprint: true)', 400);
  }

  const data = await authService.corporateMpinLogin({
    identifier: loginIdentifier,
    mpin: isFingerprint ? null : mpin,
    fingerprint: isFingerprint,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: data.verificationRequired
      ? 'Verify this device to continue. OTP sent to your email.'
      : 'Login successful',
    data,
  });
});

const verifyLoginDevice = asyncHandler(async (req, res) => {
  const data = await deviceVerificationService.verifyLoginDevice({
    verificationToken: req.body?.verificationToken,
    otp: req.body?.otp,
    role: 'corporate',
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Device verified. Login successful',
    data,
  });
});

const resendLoginDeviceOtp = asyncHandler(async (req, res) => {
  const data = await deviceVerificationService.resendLoginDeviceOtp({
    verificationToken: req.body?.verificationToken,
    role: 'corporate',
  });

  res.json({
    success: true,
    message: 'OTP sent to your email',
    data,
  });
});

const requestForgotMpinOtp = asyncHandler(async (req, res) => {
  const email = req.body.email || req.body.identifier;

  if (!email) {
    throw new AppError('email is required', 400);
  }

  const data = await authService.requestForgotMpinOtp({
    email,
    role: 'corporate',
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'OTP sent successfully',
    data,
  });
});

const verifyForgotMpinOtp = asyncHandler(async (req, res) => {
  const email = req.body.email || req.body.identifier;
  const { otp } = req.body;

  if (!email || !otp) {
    throw new AppError('email and otp are required', 400);
  }

  const data = await authService.verifyForgotMpinOtp({
    email,
    otp,
    role: 'corporate',
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'OTP verified successfully. You can now reset your M-PIN.',
    data,
  });
});

const resetForgotMpin = asyncHandler(async (req, res) => {
  const { resetToken, mpin, confirmMpin } = req.body;

  if (!resetToken || !mpin || !confirmMpin) {
    throw new AppError('resetToken, mpin and confirmMpin are required', 400);
  }

  const data = await authService.resetMpinWithOtp({
    resetToken,
    mpin,
    confirmMpin,
    role: 'corporate',
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'M-PIN updated successfully. Please login with your new M-PIN.',
    data,
  });
});

const changeMpin = asyncHandler(async (req, res) => {
  const { currentMpin, newMpin, confirmMpin } = req.body || {};
  if (!currentMpin || !newMpin || !confirmMpin) {
    throw new AppError('currentMpin, newMpin and confirmMpin are required', 400);
  }

  const data = await authService.changeMpin({
    userId: req.user.id,
    currentMpin,
    newMpin,
    confirmMpin,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'M-PIN changed successfully',
    data,
  });
});

const getProfile = asyncHandler(async (req, res) => {
  const data = await authService.getProfile(req.user.id);

  res.json({
    success: true,
    message: 'Profile fetched successfully',
    data,
  });
});

const refreshToken = asyncHandler(async (req, res) => {
  const { refreshToken: token } = req.body;

  if (!token) {
    throw new AppError('refreshToken is required', 400);
  }

  const data = await authService.refreshSession({
    refreshToken: token,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Token refreshed successfully',
    data,
  });
});

const logout = asyncHandler(async (req, res) => {
  const data = await authService.logout({
    user: req.user,
    context: {
      ...buildRequestContext(req),
      refreshToken: req.body?.refreshToken || null,
      revokeDevices: req.body?.revokeDevices === true,
    },
  });

  res.json({
    success: true,
    message: 'Logout successful',
    data,
  });
});

module.exports = {
  activateAccount,
  changeMpin,
  checkUserExists,
  getProfile,
  login,
  lookupGst,
  logout,
  refreshToken,
  requestAccountActivationOtp,
  requestForgotMpinOtp,
  resendLoginDeviceOtp,
  resetForgotMpin,
  verifyForgotMpinOtp,
  verifyLoginDevice,
};
