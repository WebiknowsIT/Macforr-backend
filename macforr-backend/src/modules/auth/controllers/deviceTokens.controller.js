const AppError = require('../../../shared/errors/AppError');
const asyncHandler = require('../../../shared/utils/asyncHandler');
const pushService = require('../../../shared/services/push.service');

function createDeviceTokensController(appType) {
  const save = asyncHandler(async (req, res) => {
    const fcmToken = req.body?.fcm_token || req.body?.fcmToken || req.body?.token;
    const platform = req.body?.platform;
    const deviceId = req.body?.device_id || req.body?.deviceId;
    const bodyAppType = req.body?.app_type || req.body?.appType;

    if (!fcmToken) {
      throw new AppError('fcm_token is required', 400);
    }
    if (!platform) {
      throw new AppError('platform is required', 400);
    }
    if (!deviceId) {
      throw new AppError('device_id is required', 400);
    }
    if (bodyAppType && String(bodyAppType).trim().toLowerCase() !== appType) {
      throw new AppError(`app_type must be ${appType} for this API`, 400);
    }

    const data = await pushService.registerPushToken({
      userId: req.user.id,
      token: fcmToken,
      platform,
      deviceId,
      appType,
    });

    res.json({
      success: true,
      message: 'Device token saved',
      data,
    });
  });

  const remove = asyncHandler(async (req, res) => {
    const fcmToken = req.body?.fcm_token || req.body?.fcmToken || req.body?.token;
    const deviceId = req.body?.device_id || req.body?.deviceId;

    if (!fcmToken && !deviceId) {
      throw new AppError('fcm_token or device_id is required', 400);
    }

    const data = await pushService.removePushToken({
      userId: req.user.id,
      token: fcmToken,
      deviceId,
      appType,
    });

    res.json({
      success: true,
      message: 'Device token removed',
      data,
    });
  });

  return { save, remove };
}

module.exports = {
  createDeviceTokensController,
};
