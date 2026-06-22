const insightsService = require('../services/insights.service');
const asyncHandler = require('../../../shared/utils/asyncHandler');
const AppError = require('../../../shared/errors/AppError');

function parseId(value, label) {
  const id = Number(value);
  if (!id) {
    throw new AppError(`Valid ${label} is required`, 400);
  }
  return id;
}

const index = asyncHandler(async (req, res) => {
  const data = await insightsService.listInvestorInsights({ query: req.query });

  res.json({
    success: true,
    message: 'Insights fetched successfully',
    data,
  });
});

const show = asyncHandler(async (req, res) => {
  const data = await insightsService.getInvestorInsightById(
    parseId(req.params.id, 'insight id')
  );

  res.json({
    success: true,
    message: 'Insight details fetched successfully',
    data,
  });
});

module.exports = {
  index,
  show,
};
