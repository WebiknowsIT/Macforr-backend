const asyncHandler = require('../../../shared/utils/asyncHandler');
const portfolioService = require('../services/portfolio.service');
const privateHoldingsService = require('../services/privateHoldings.service');

const getPortfolio = asyncHandler(async (req, res) => {
  const data = await portfolioService.getPortfolio({
    userId: req.user.id,
    query: req.query,
  });

  res.json({
    success: true,
    message: 'Portfolio fetched successfully',
    data,
  });
});

const getPortfolioDetail = asyncHandler(async (req, res) => {
  const data = await portfolioService.getPortfolioDetail({
    userId: req.user.id,
    query: req.query,
    req,
  });

  res.json({
    success: true,
    message: 'Portfolio detail fetched successfully',
    data,
  });
});

const getPrivateHoldings = asyncHandler(async (req, res) => {
  const data = await privateHoldingsService.listPrivateHoldings({
    userId: req.user.id,
    req,
  });

  res.json({
    success: true,
    message: 'Private holdings fetched successfully',
    data,
  });
});

const getPrivateHolding = asyncHandler(async (req, res) => {
  const data = await privateHoldingsService.getPrivateHolding({
    userId: req.user.id,
    holdingId: req.params.id,
    req,
  });

  res.json({
    success: true,
    message: 'Private holding fetched successfully',
    data,
  });
});

module.exports = {
  getPortfolio,
  getPortfolioDetail,
  getPrivateHoldings,
  getPrivateHolding,
};
