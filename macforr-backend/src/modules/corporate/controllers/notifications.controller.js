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

const dispatchNotifications = asyncHandler(async (req, res) => {
  const data = await notificationsService.dispatchNotifications();

  res.json({
    success: true,
    message: data.created
      ? 'Expiry notifications sent'
      : 'No expiry notifications were due',
    data,
  });
});

module.exports = {
  listNotifications,
  dispatchNotifications,
};
