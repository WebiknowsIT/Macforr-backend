const investorsService = require('../services/investorsService');
const { asyncHandler, buildRequestContext, parseId } = require('./shared');
const AppError = require('../../../shared/errors/AppError');
const {
  buildInvestorLogoUrl,
  resolvePublicUploadUrl,
  validateProfileLogoDimensions,
  PROFILE_LOGO_MAX_BYTES,
  PROFILE_LOGO_MAX_WIDTH,
  PROFILE_LOGO_MAX_HEIGHT,
} = require('../../../shared/middlewares/upload.middleware');
const { respondProfileLogoUpload } = require('./profileLogoUpload');

const index = asyncHandler(async (req, res) => {
  const data = await investorsService.listInvestors({ query: req.query });

  res.json({
    success: true,
    message: 'Investor list fetched successfully',
    data,
  });
});

const show = asyncHandler(async (req, res) => {
  const data = await investorsService.getInvestorDetails(parseId(req.params.id, 'investor id'));

  res.json({
    success: true,
    message: 'Investor details fetched successfully',
    data,
  });
});

const update = asyncHandler(async (req, res) => {
  const data = await investorsService.updateInvestor({
    investorId: parseId(req.params.id, 'investor id'),
    payload: req.body,
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Investor updated successfully',
    data,
  });
});

const uploadLogo = asyncHandler(async (req, res) => {
  await respondProfileLogoUpload({
    req,
    res,
    AppError,
    buildUrl: buildInvestorLogoUrl,
    resolvePublicUploadUrl,
    validateProfileLogoDimensions,
    PROFILE_LOGO_MAX_BYTES,
    PROFILE_LOGO_MAX_WIDTH,
    PROFILE_LOGO_MAX_HEIGHT,
    label: 'Investor logo',
  });
});

module.exports = {
  index,
  show,
  update,
  uploadLogo,
};
