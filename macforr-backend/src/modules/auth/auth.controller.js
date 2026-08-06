const AppError = require('../../shared/errors/AppError');
const asyncHandler = require('../../shared/utils/asyncHandler');
const authService = require('./auth.service');

function buildRequestContext(req) {
  return {
    ipAddress: req.ip,
    userAgent: req.get('user-agent') || null,
    deviceName: req.get('x-device-name') || null,
  };
}

const adminLogin = asyncHandler(async (req, res) => {
  const { identifier, password } = req.body;

  if (!identifier || !password) {
    throw new AppError('identifier and password are required', 400);
  }

  const data = await authService.adminLogin({
    identifier,
    password,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Admin login successful',
    data,
  });
});

const registerInvestor = asyncHandler(async (req, res) => {
  const data = await authService.registerInvestor({
    payload: req.body,
    context: buildRequestContext(req),
  });

  res.status(201).json({
    success: true,
    message: 'Investor registered successfully',
    data,
  });
});

const registerCorporate = asyncHandler(async (req, res) => {
  const data = await authService.registerCorporate({
    payload: req.body,
    context: buildRequestContext(req),
  });

  res.status(201).json({
    success: true,
    message: 'Corporate registered successfully',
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

const requestOtp = asyncHandler(async (req, res) => {
  const { identifier, role } = req.body;

  if (!identifier || !role) {
    throw new AppError('identifier and role are required', 400);
  }

  const data = await authService.requestOtp({
    identifier,
    role,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'OTP sent successfully',
    data,
  });
});

const requestInvestorOtp = asyncHandler(async (req, res) => {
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

const requestCorporateOtp = asyncHandler(async (req, res) => {
  const { identifier } = req.body;

  if (!identifier) {
    throw new AppError('identifier is required', 400);
  }

  const data = await authService.requestOtp({
    identifier,
    role: 'corporate',
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'OTP sent successfully',
    data,
  });
});

const verifyOtp = asyncHandler(async (req, res) => {
  const { identifier, role, otp } = req.body;

  if (!identifier || !role || !otp) {
    throw new AppError('identifier, role and otp are required', 400);
  }

  const data = await authService.verifyOtp({
    identifier,
    role,
    otp,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Login successful',
    data,
  });
});

const verifyInvestorOtp = asyncHandler(async (req, res) => {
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

const investorMpinLogin = asyncHandler(async (req, res) => {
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

const verifyCorporateOtp = asyncHandler(async (req, res) => {
  const { identifier, otp } = req.body;

  if (!identifier || !otp) {
    throw new AppError('identifier and otp are required', 400);
  }

  const data = await authService.verifyOtp({
    identifier,
    role: 'corporate',
    otp,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Login successful',
    data,
  });
});

const refreshToken = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    throw new AppError('refreshToken is required', 400);
  }

  const data = await authService.refreshSession({
    refreshToken,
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

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword, confirmNewPassword } = req.body;

  const data = await authService.changePassword({
    userId: req.user.id,
    currentPassword,
    newPassword,
    confirmNewPassword,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Password changed successfully. Please login again.',
    data,
  });
});

module.exports = {
  adminLogin,
  changePassword,
  getProfile,
  investorMpinLogin,
  logout,
  registerCorporate,
  registerInvestor,
  refreshToken,
  requestCorporateOtp,
  requestInvestorOtp,
  requestOtp,
  verifyCorporateOtp,
  verifyInvestorOtp,
  verifyOtp,
};
