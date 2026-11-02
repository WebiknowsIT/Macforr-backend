const asyncHandler = require('../../../shared/utils/asyncHandler');
const analyticsService = require('../services/analytics.service');

const recordEvents = asyncHandler(async (req, res) => {
  const body = req.body || {};
  const data = await analyticsService.recordEvents({
    userId: req.user.id,
    events: body.events ?? (body.event ? [body] : undefined),
  });

  res.json({
    success: true,
    message: 'Analytics events recorded',
    data,
  });
});

const getPageAnalytics = asyncHandler(async (req, res) => {
  const data = await analyticsService.getPageAnalytics({
    userId: req.user.id,
    range: req.query.range,
  });

  res.json({
    success: true,
    message: 'Page analytics fetched successfully',
    data,
  });
});

const exportPageAnalytics = asyncHandler(async (req, res) => {
  const { fileName, csv } = await analyticsService.exportPageAnalyticsCsv({
    userId: req.user.id,
    range: req.query.range,
  });

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
  res.send(csv);
});

const getReelAnalytics = asyncHandler(async (req, res) => {
  const data = await analyticsService.getReelAnalytics({
    userId: req.user.id,
    reelId: req.params.id,
    range: req.query.range,
  });

  res.json({
    success: true,
    message: 'Ad analytics fetched successfully',
    data,
  });
});

module.exports = {
  recordEvents,
  getPageAnalytics,
  exportPageAnalytics,
  getReelAnalytics,
};
