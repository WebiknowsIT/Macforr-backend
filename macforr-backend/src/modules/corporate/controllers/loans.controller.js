const asyncHandler = require('../../../shared/utils/asyncHandler');
const loansService = require('../services/loans.service');

function buildRequestContext(req) {
  return {
    ipAddress: req.ip,
    userAgent: req.get('user-agent') || null,
    deviceName: req.get('x-device-name') || null,
  };
}

const getFilters = asyncHandler(async (req, res) => {
  const data = await loansService.getFilters();

  res.json({
    success: true,
    message: 'Loan filters fetched successfully',
    data,
  });
});

const listLoans = asyncHandler(async (req, res) => {
  const data = await loansService.listLoans({ query: req.query });

  res.json({
    success: true,
    message: 'Loan options fetched successfully',
    data,
  });
});

const getLoan = asyncHandler(async (req, res) => {
  const data = await loansService.getLoanById({
    loanId: req.params.id,
    query: req.query,
  });

  res.json({
    success: true,
    message: 'Loan details fetched successfully',
    data,
  });
});

const applyForLoan = asyncHandler(async (req, res) => {
  const data = await loansService.applyForLoan({
    userId: req.user.id,
    loanId: req.params.id,
    payload: req.body,
    context: buildRequestContext(req),
  });

  res.status(201).json({
    success: true,
    message: 'Loan application submitted successfully',
    data,
  });
});

const listApplications = asyncHandler(async (req, res) => {
  const data = await loansService.listApplications({
    userId: req.user.id,
    query: req.query,
  });

  res.json({
    success: true,
    message: 'Loan applications fetched successfully',
    data,
  });
});

const getApplication = asyncHandler(async (req, res) => {
  const data = await loansService.getApplicationById({
    userId: req.user.id,
    applicationId: req.params.id,
  });

  res.json({
    success: true,
    message: 'Loan application fetched successfully',
    data,
  });
});

const cancelApplication = asyncHandler(async (req, res) => {
  const data = await loansService.cancelApplication({
    userId: req.user.id,
    applicationId: req.params.id,
    payload: req.body,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Loan application cancelled successfully',
    data,
  });
});

module.exports = {
  getFilters,
  listLoans,
  getLoan,
  applyForLoan,
  listApplications,
  getApplication,
  cancelApplication,
};
