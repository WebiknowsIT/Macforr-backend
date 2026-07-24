const asyncHandler = require('../../../shared/utils/asyncHandler');
const investorsService = require('../services/investors.service');

function buildRequestContext(req) {
  return {
    ipAddress: req.ip,
    userAgent: req.get('user-agent') || null,
    deviceName: req.get('x-device-name') || null,
  };
}

const listInvestors = asyncHandler(async (req, res) => {
  const data = await investorsService.listInvestors({
    userId: req.user.id,
    query: req.query,
  });

  res.json({
    success: true,
    message: 'Investors fetched successfully',
    data,
  });
});

const getInvestor = asyncHandler(async (req, res) => {
  const data = await investorsService.getInvestor({
    userId: req.user.id,
    investorRecordId: req.params.id,
  });

  res.json({
    success: true,
    message: 'Investor fetched successfully',
    data,
  });
});

const addInvestor = asyncHandler(async (req, res) => {
  const data = await investorsService.addInvestor({
    userId: req.user.id,
    payload: req.body,
    context: buildRequestContext(req),
  });

  res.status(201).json({
    success: true,
    message: 'Investor added successfully',
    data,
  });
});

const updateInvestor = asyncHandler(async (req, res) => {
  const data = await investorsService.updateInvestor({
    userId: req.user.id,
    investorRecordId: req.params.id,
    payload: req.body,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Investor updated successfully',
    data,
  });
});

const deleteInvestor = asyncHandler(async (req, res) => {
  const data = await investorsService.deleteInvestor({
    userId: req.user.id,
    investorRecordId: req.params.id,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Investor removed successfully',
    data,
  });
});

const importInvestors = asyncHandler(async (req, res) => {
  const data = await investorsService.importInvestors({
    userId: req.user.id,
    payload: req.body,
    context: buildRequestContext(req),
  });

  res.status(201).json({
    success: true,
    message: 'Investor import completed',
    data,
  });
});

module.exports = {
  listInvestors,
  getInvestor,
  addInvestor,
  updateInvestor,
  deleteInvestor,
  importInvestors,
};
