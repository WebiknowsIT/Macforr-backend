const asyncHandler = require('../../../shared/utils/asyncHandler');
const inboxService = require('../../../shared/services/notificationInbox.service');
const settingsService = require('../../../shared/services/notificationSettings.service');

function readFlag(value) {
  if (value === undefined || value === null || value === '') return true;
  if (value === false || value === 'false' || value === 0 || value === '0') return false;
  return true;
}

function createNotificationInboxController(appType) {
  const list = asyncHandler(async (req, res) => {
    const data = await inboxService.listNotifications({
      userId: req.user.id,
      query: req.query,
    });

    res.json({
      success: true,
      message: 'Notifications fetched successfully',
      data,
    });
  });

  const unreadCount = asyncHandler(async (req, res) => {
    const count = await inboxService.countUnread(req.user.id);

    res.json({
      success: true,
      message: 'Unread count fetched successfully',
      data: { unreadCount: count },
    });
  });

  const markRead = asyncHandler(async (req, res) => {
    const isRead = readFlag(req.body?.isRead ?? req.body?.is_read);
    const data = await inboxService.setReadState({
      userId: req.user.id,
      notificationId: req.params.id,
      isRead,
    });

    res.json({
      success: true,
      message: isRead ? 'Notification marked as read' : 'Notification marked as unread',
      data,
    });
  });

  const markAllRead = asyncHandler(async (req, res) => {
    const data = await inboxService.markAllRead({ userId: req.user.id });

    res.json({
      success: true,
      message: 'All notifications marked as read',
      data,
    });
  });

  const getSettings = asyncHandler(async (req, res) => {
    const data = await settingsService.getSettings({ userId: req.user.id, appType });

    res.json({
      success: true,
      message: 'Notification settings fetched successfully',
      data,
    });
  });

  const updateSettings = asyncHandler(async (req, res) => {
    const data = await settingsService.updateSettings({
      userId: req.user.id,
      appType,
      payload: req.body || {},
    });

    res.json({
      success: true,
      message: 'Notification settings updated',
      data,
    });
  });

  const remove = asyncHandler(async (req, res) => {
    const data = await inboxService.deleteNotifications({
      userId: req.user.id,
      notificationIds: req.body?.notification_ids ?? req.body?.notificationIds,
    });

    res.json({
      success: true,
      message: data.deletedCount
        ? `${data.deletedCount} notification(s) deleted`
        : 'No matching notifications to delete',
      data,
    });
  });

  return { list, unreadCount, markRead, markAllRead, getSettings, updateSettings, remove };
}

module.exports = {
  createNotificationInboxController,
};
