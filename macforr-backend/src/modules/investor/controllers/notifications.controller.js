const asyncHandler = require('../../../shared/utils/asyncHandler');
const notificationsService = require('../services/notifications.service');

const listNotifications = asyncHandler(async (req, res) => {
  const data = await notificationsService.listMyNotifications({
    userId: req.user.id,
  });

  res.json({
    success: true,
    message: 'Notifications fetched successfully',
    data,
  });
});

module.exports = {
  listNotifications,
};
