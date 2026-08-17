const dashboardService = require('../services/dashboardService');
const { asyncHandler } = require('./shared');

module.exports = asyncHandler(async (req, res) => {
  const data = await dashboardService.getDashboard(req.query);

  res.json({
    success: true,
    message: 'Dashboard fetched successfully',
    data,
  });
});
