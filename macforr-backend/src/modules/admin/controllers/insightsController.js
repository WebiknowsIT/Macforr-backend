const insightsService = require('../services/insightsService');
const { asyncHandler, buildRequestContext, parseId } = require('./shared');

const index = asyncHandler(async (req, res) => {
  const data = await insightsService.listInsights({ query: req.query });

  res.json({
    success: true,
    message: 'Insights list fetched successfully',
    data,
  });
});

const show = asyncHandler(async (req, res) => {
  const data = await insightsService.getInsightById(parseId(req.params.id, 'insight id'));

  res.json({
    success: true,
    message: 'Insight details fetched successfully',
    data,
  });
});

const store = asyncHandler(async (req, res) => {
  const data = await insightsService.addInsight({
    payload: req.body,
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.status(201).json({
    success: true,
    message: 'Insight created successfully',
    data,
  });
});

const update = asyncHandler(async (req, res) => {
  const data = await insightsService.updateInsight({
    insightId: parseId(req.params.id, 'insight id'),
    payload: req.body,
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Insight updated successfully',
    data,
  });
});

const destroy = asyncHandler(async (req, res) => {
  await insightsService.deleteInsight({
    insightId: parseId(req.params.id, 'insight id'),
    actor: req.user,
    context: buildRequestContext(req),
  });

  res.json({
    success: true,
    message: 'Insight deleted successfully',
    data: [],
  });
});

module.exports = {
  index,
  show,
  store,
  update,
  destroy,
};
