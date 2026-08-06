const AppError = require('../../../shared/errors/AppError');
const asyncHandler = require('../../../shared/utils/asyncHandler');
const authService = require('../../auth/auth.service');

function buildRequestContext(req) {
  return {
    ipAddress: req.ip,
    userAgent: req.get('user-agent') || null,
    deviceName: req.get('x-device-name') || null,
  };
}

const login = asyncHandler(async (req, res) => {
  const { identifier, email, mpin } = req.body;
  const loginIdentifier = identifier || email;

  if (!loginIdentifier || !mpin) {
    throw new AppError('identifier and mpin are required', 400);
  }

  const data = await authService.investorMpinLogin({
    identifier: loginIdentifier,
    mpin,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Login successful',
    data,
  });
});

const requestLoginOtp = asyncHandler(async (req, res) => {
  const { identifier } = req.body;

  if (!identifier) {
    throw new AppError('identifier is required', 400);
  }

  const data = await authService.requestOtp({
    identifier,
    role: 'investor',
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'OTP sent successfully',
    data,
  });
});

const verifyLoginOtp = asyncHandler(async (req, res) => {
  const { identifier, otp } = req.body;

  if (!identifier || !otp) {
    throw new AppError('identifier and otp are required', 400);
  }

  const data = await authService.verifyOtp({
    identifier,
    role: 'investor',
    otp,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Login successful',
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
  getProfile,
  login,
  logout,
  refreshToken,
  requestLoginOtp,
  verifyLoginOtp,
};
