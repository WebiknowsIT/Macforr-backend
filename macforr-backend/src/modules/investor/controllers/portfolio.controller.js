const asyncHandler = require('../../../shared/utils/asyncHandler');
const portfolioService = require('../services/portfolio.service');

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

module.exports = {
  getPortfolio,
};
