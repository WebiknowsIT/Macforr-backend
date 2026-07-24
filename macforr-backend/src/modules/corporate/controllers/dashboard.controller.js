const asyncHandler = require('../../../shared/utils/asyncHandler');
const dashboardService = require('../services/dashboard.service');

const getDashboard = asyncHandler(async (req, res) => {
  const data = await dashboardService.getDashboard({ userId: req.user.id });

  res.json({
    success: true,
    message: 'Dashboard fetched successfully',
    data,
  });
});

module.exports = {
  getDashboard,
};
