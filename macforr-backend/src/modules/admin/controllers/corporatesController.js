const corporatesService = require('../services/corporatesService');
const { asyncHandler, buildRequestContext, parseId } = require('./shared');
const AppError = require('../../../shared/errors/AppError');
const {
  buildCorporateLogoUrl,
  resolvePublicUploadUrl,
  validateProfileLogoDimensions,
  PROFILE_LOGO_MAX_BYTES,
  PROFILE_LOGO_MAX_WIDTH,
  PROFILE_LOGO_MAX_HEIGHT,
} = require('../../../shared/middlewares/upload.middleware');
const { respondProfileLogoUpload } = require('./profileLogoUpload');

const index = asyncHandler(async (req, res) => {
  const data = await corporatesService.listCorporates({ query: req.query });

  res.json({
    success: true,
    message: 'Corporate list fetched successfully',
    data,
  });
});

const options = asyncHandler(async (req, res) => {
  const data = await corporatesService.listCorporateOptions();

  res.json({
    success: true,
    message: 'Corporate options fetched successfully',
    data,
  });
});

const show = asyncHandler(async (req, res) => {
  const data = await corporatesService.getCorporateDetails(
    parseId(req.params.id, 'corporate id')
  );

  res.json({
    success: true,
    message: 'Corporate details fetched successfully',
    data,
  });
});

const update = asyncHandler(async (req, res) => {
  const data = await corporatesService.updateCorporate({
    corporateId: parseId(req.params.id, 'corporate id'),
    payload: req.body,
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Corporate updated successfully',
    data,
  });
});

const uploadDocument = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('PDF file is required (field: file)', 400);
  }

  const data = await corporatesService.uploadCorporateDocument({
    corporateId: parseId(req.params.id, 'corporate id'),
    payload: req.body || {},
    file: req.file,
    req,
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.status(201).json({
    success: true,
    message: 'Document uploaded successfully',
    data,
  });
});

const destroyDocument = asyncHandler(async (req, res) => {
  const data = await corporatesService.deleteCorporateDocument({
    corporateId: parseId(req.params.id, 'corporate id'),
    documentId: parseId(req.params.documentId, 'document id'),
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Document deleted successfully',
    data,
  });
});

const uploadLogo = asyncHandler(async (req, res) => {
  await respondProfileLogoUpload({
    req,
    res,
    AppError,
    buildUrl: buildCorporateLogoUrl,
    resolvePublicUploadUrl,
    validateProfileLogoDimensions,
    PROFILE_LOGO_MAX_BYTES,
    PROFILE_LOGO_MAX_WIDTH,
    PROFILE_LOGO_MAX_HEIGHT,
    label: 'Corporate logo',
  });
});

module.exports = {
  index,
  options,
  show,
  update,
  uploadDocument,
  destroyDocument,
  uploadLogo,
};
