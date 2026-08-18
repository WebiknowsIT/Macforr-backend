const path = require('path');
const fs = require('fs');
const loansService = require('../services/loansService');
const { asyncHandler, buildRequestContext, parseId } = require('./shared');
const AppError = require('../../../shared/errors/AppError');
const {
  buildLoanLogoUrl,
  resolvePublicUploadUrl,
  validateLoanLogoDimensions,
  LOAN_LOGO_MAX_BYTES,
  LOAN_LOGO_MAX_WIDTH,
  LOAN_LOGO_MAX_HEIGHT,
} = require('../../../shared/middlewares/upload.middleware');

const index = asyncHandler(async (req, res) => {
  const data = await loansService.listLoans({ query: req.query });

  res.json({
    success: true,
    message: 'Loan products fetched successfully',
    data,
  });
});

const show = asyncHandler(async (req, res) => {
  const data = await loansService.getLoanById(parseId(req.params.id, 'loan id'));

  res.json({
    success: true,
    message: 'Loan product fetched successfully',
    data,
  });
});

const store = asyncHandler(async (req, res) => {
  const data = await loansService.addLoan({
    payload: req.body,
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.status(201).json({
    success: true,
    message: 'Loan product created successfully',
    data,
  });
});

const update = asyncHandler(async (req, res) => {
  const data = await loansService.updateLoan({
    loanId: parseId(req.params.id, 'loan id'),
    payload: req.body,
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Loan product updated successfully',
    data,
  });
});

const destroy = asyncHandler(async (req, res) => {
  await loansService.deleteLoan({
    loanId: parseId(req.params.id, 'loan id'),
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Loan product deleted successfully',
    data: [],
  });
});

const listApplications = asyncHandler(async (req, res) => {
  const data = await loansService.listLoanApplications({ query: req.query });

  res.json({
    success: true,
    message: 'Loan applications fetched successfully',
    data,
  });
});

const showApplication = asyncHandler(async (req, res) => {
  const data = await loansService.getLoanApplicationById(
    parseId(req.params.id, 'application id')
  );

  res.json({
    success: true,
    message: 'Loan application fetched successfully',
    data,
  });
});

const updateApplicationStatus = asyncHandler(async (req, res) => {
  const data = await loansService.updateLoanApplicationStatus({
    applicationId: parseId(req.params.id, 'application id'),
    payload: req.body,
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Loan application status updated successfully',
    data,
  });
});

const uploadImage = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('Image file is required (field: file)', 400);
  }

  const absolutePath = path.join(req.file.destination, req.file.filename);

  try {
    const dimensions = validateLoanLogoDimensions(absolutePath);
    const storedPath = buildLoanLogoUrl(req, req.file.filename);
    const url = resolvePublicUploadUrl(storedPath, req);

    res.status(201).json({
      success: true,
      message: 'Loan logo uploaded successfully',
      data: {
        url,
        path: storedPath,
        filename: req.file.filename,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        size: req.file.size,
        width: dimensions.width,
        height: dimensions.height,
        maxBytes: LOAN_LOGO_MAX_BYTES,
        maxWidth: LOAN_LOGO_MAX_WIDTH,
        maxHeight: LOAN_LOGO_MAX_HEIGHT,
      },
    });
  } catch (error) {
    if (fs.existsSync(absolutePath)) {
      fs.unlinkSync(absolutePath);
    }
    throw error;
  }
});

module.exports = {
  index,
  show,
  store,
  update,
  destroy,
  listApplications,
  showApplication,
  updateApplicationStatus,
  uploadImage,
};
