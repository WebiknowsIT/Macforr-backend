const corporateCardsService = require('../services/corporateCardsService');
const AppError = require('../../../shared/errors/AppError');
const { buildUploadedFileUrl, resolvePublicUploadUrl } = require('../../../shared/middlewares/upload.middleware');
const { asyncHandler, buildRequestContext, parseId } = require('./shared');

const index = asyncHandler(async (req, res) => {
  const data = await corporateCardsService.listCards({ query: req.query });
  res.json({ success: true, message: 'Corporate cards fetched successfully', data });
});

const options = asyncHandler(async (req, res) => {
  const data = await corporateCardsService.listActiveCardOptions();
  res.json({ success: true, message: 'Corporate card options fetched successfully', data });
});

const show = asyncHandler(async (req, res) => {
  const data = await corporateCardsService.getCardById(parseId(req.params.id, 'corporate card id'));
  res.json({ success: true, message: 'Corporate card fetched successfully', data });
});

const store = asyncHandler(async (req, res) => {
  const data = await corporateCardsService.addCard({
    payload: req.body,
    actor: req.user,
    context: buildRequestContext(req),
  });
  res.status(201).json({ success: true, message: 'Corporate card created successfully', data });
});

const update = asyncHandler(async (req, res) => {
  const data = await corporateCardsService.updateCard({
    cardId: parseId(req.params.id, 'corporate card id'),
    payload: req.body,
    actor: req.user,
    context: buildRequestContext(req),
  });
  res.json({ success: true, message: 'Corporate card updated successfully', data });
});

const destroy = asyncHandler(async (req, res) => {
  await corporateCardsService.deleteCard({
    cardId: parseId(req.params.id, 'corporate card id'),
    actor: req.user,
    context: buildRequestContext(req),
  });
  res.json({ success: true, message: 'Corporate card deleted successfully', data: [] });
});

const listApplications = asyncHandler(async (req, res) => {
  const data = await corporateCardsService.listApplications({ query: req.query });
  res.json({ success: true, message: 'Corporate card applications fetched successfully', data });
});

const listCardApplications = asyncHandler(async (req, res) => {
  const data = await corporateCardsService.listApplicationsByCardId({
    cardId: parseId(req.params.id, 'corporate card id'),
    query: req.query,
  });
  res.json({
    success: true,
    message: 'Corporate card applications fetched successfully',
    data,
  });
});

const showApplication = asyncHandler(async (req, res) => {
  const data = await corporateCardsService.getApplicationById(
    parseId(req.params.id, 'application id')
  );
  res.json({ success: true, message: 'Corporate card application fetched successfully', data });
});

const reviewApplication = asyncHandler(async (req, res) => {
  const data = await corporateCardsService.reviewApplication({
    applicationId: parseId(req.params.id, 'application id'),
    payload: req.body,
    actor: req.user,
    context: buildRequestContext(req),
  });
  res.json({ success: true, message: 'Corporate card application reviewed successfully', data });
});

const uploadImage = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('Image file is required', 400);
  }

  const storedPath = buildUploadedFileUrl(req, req.file.filename);
  const url = resolvePublicUploadUrl(storedPath, req);

  res.status(201).json({
    success: true,
    message: 'Image uploaded successfully',
    data: {
      url,
      path: storedPath,
      filename: req.file.filename,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
    },
  });
});

module.exports = {
  index,
  options,
  show,
  store,
  update,
  destroy,
  listApplications,
  listCardApplications,
  showApplication,
  reviewApplication,
  uploadImage,
};
