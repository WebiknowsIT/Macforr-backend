const AppError = require('../../../shared/errors/AppError');
const asyncHandler = require('../../../shared/utils/asyncHandler');
const authService = require('../../auth/auth.service');
const pushService = require('../../../shared/services/push.service');

function buildRequestContext(req) {
  return {
    ipAddress: req.ip,
    userAgent: req.get('user-agent') || null,
    deviceName: req.get('x-device-name') || null,
  };
}

const checkUserExists = asyncHandler(async (req, res) => {
  const { identifier, email, phone } = req.body;
  const loginIdentifier = identifier || email || phone;

  if (!loginIdentifier) {
    throw new AppError('identifier (email or mobile) is required', 400);
  }

  const data = await authService.checkUserExists({
    identifier: loginIdentifier,
    role: 'corporate',
  });

  res.json({
    success: true,
    message: data.exists ? 'User found' : 'User not available',
    data,
  });
});

const login = asyncHandler(async (req, res) => {
  const { identifier, email, phone, mpin, fingerprint, pushToken } = req.body;
  const loginIdentifier = identifier || email || phone;
  const isFingerprint = fingerprint === true || fingerprint === 'true' || fingerprint === 1 || fingerprint === '1';

  if (!loginIdentifier) {
    throw new AppError('identifier (email or mobile) is required', 400);
  }

  if (!isFingerprint && !mpin) {
    throw new AppError('identifier (email or mobile) and mpin are required (or fingerprint: true)', 400);
  }

  const data = await authService.corporateMpinLogin({
    identifier: loginIdentifier,
    mpin: isFingerprint ? null : mpin,
    fingerprint: isFingerprint,
    context: buildRequestContext(req),
  });

  if (pushToken) {
    data.push = await pushService.registerPushToken({
      userId: data.user.id,
      token: pushToken,
    });
  }

  res.json({
    success: true,
    message: 'Login successful',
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

  if (req.body?.pushToken) {
    await pushService.removePushToken({
      userId: req.user.id,
      token: req.body.pushToken,
    });
  }

  res.json({
    success: true,
    message: 'Logout successful',
    data,
  });
});

module.exports = {
  checkUserExists,
  getProfile,
  login,
  logout,
  refreshToken,
  requestForgotMpinOtp,
  resetForgotMpin,
  verifyForgotMpinOtp,
};
