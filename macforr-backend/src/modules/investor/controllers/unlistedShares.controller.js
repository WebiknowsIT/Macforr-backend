const unlistedSharesService = require('../services/unlistedShares.service');
const asyncHandler = require('../../../shared/utils/asyncHandler');

function parseId(value, label) {
  const id = Number(value);

  if (!id) {
    const AppError = require('../../../shared/errors/AppError');
    throw new AppError(`Valid ${label} is required`, 400);
  }

  return id;
}

const index = asyncHandler(async (req, res) => {
  const data = await unlistedSharesService.listInvestorUnlistedShares({ query: req.query });

  res.json({
    success: true,
    message: 'Unlisted shares fetched successfully',
    data,
  });
});

const show = asyncHandler(async (req, res) => {
  const data = await unlistedSharesService.getInvestorUnlistedShareDetail(
    parseId(req.params.id, 'unlisted share id')
  );

  res.json({
    success: true,
    message: 'Unlisted share details fetched successfully',
    data,
  });
});

const pricing = asyncHandler(async (req, res) => {
  const data = await unlistedSharesService.getInvestorUnlistedSharePricing(
    parseId(req.params.id, 'unlisted share id')
  );

  res.json({
    success: true,
    message: 'Unlisted share pricing fetched successfully',
    data,
  });
});

const quote = asyncHandler(async (req, res) => {
  const data = await unlistedSharesService.quoteUnlistedSharePurchase(
    parseId(req.params.id, 'unlisted share id'),
    req.body.quantity
  );

  res.json({
    success: true,
    message: 'Quote calculated successfully',
    data,
  });
});

const priceHistory = asyncHandler(async (req, res) => {
  const data = await unlistedSharesService.getInvestorUnlistedSharePriceHistory(
    parseId(req.params.id, 'unlisted share id'),
    { range: req.query.range }
  );

  res.json({
    success: true,
    message: 'Unlisted share price history fetched successfully',
    data,
  });
});

module.exports = {
  index,
  priceHistory,
  show,
  pricing,
  quote,
};
