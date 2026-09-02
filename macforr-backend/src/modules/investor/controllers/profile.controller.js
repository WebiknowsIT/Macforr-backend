const AppError = require('../../../shared/errors/AppError');
const asyncHandler = require('../../../shared/utils/asyncHandler');
const profileService = require('../services/profile.service');

function buildRequestContext(req) {
  return {
    ipAddress: req.ip,
    userAgent: req.get('user-agent') || null,
    deviceName: req.get('x-device-name') || null,
  };
}

const getProfile = asyncHandler(async (req, res) => {
  const data = await profileService.getProfile(req.user.id, req);

  res.json({
    success: true,
    message: 'Profile fetched successfully',
    data,
  });
});

const changeBankAccount = asyncHandler(async (req, res) => {
  const accountNumber = req.body.accountNumber || req.body.id_number || req.body.account_number;
  const ifsc = req.body.ifsc;

  if (!accountNumber || !ifsc) {
    throw new AppError('accountNumber and ifsc are required', 400);
  }

  const data = await profileService.changeBankAccount({
    userId: req.user.id,
    accountNumber,
    ifsc,
    context: buildRequestContext(req),
    req,
  });

  res.json({
    success: true,
    message: 'Bank account updated successfully',
    data,
  });
});

module.exports = {
  getProfile,
  changeBankAccount,
};
