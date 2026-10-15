const AppError = require('../../../shared/errors/AppError');
const asyncHandler = require('../../../shared/utils/asyncHandler');
const devicesService = require('../../auth/devices.service');
const pushService = require('../../../shared/services/push.service');

function buildRequestContext(req) {
  return {
    ipAddress: req.ip,
    userAgent: req.get('user-agent') || null,
    deviceName: req.get('x-device-name') || req.body?.deviceName || null,
  };
}

function createDevicesController(expectedRole) {
  const register = asyncHandler(async (req, res) => {
    const {
      deviceId,
      deviceName,
      platform,
      publicKey,
      biometricEnabled,
    } = req.body;

    if (!deviceId) {
      throw new AppError('deviceId is required', 400);
    }

    const data = await devicesService.registerDevice({
      userId: req.user.id,
      expectedRole,
      deviceId,
      deviceName,
      platform,
      publicKey,
      biometricEnabled,
      context: buildRequestContext(req),
    });

    res.status(201).json({
      success: true,
      message: 'Device registered for biometric login',
      data,
    });
  });

  const list = asyncHandler(async (req, res) => {
    const data = await devicesService.listDevices({
      userId: req.user.id,
      expectedRole,
    });

    res.json({
      success: true,
      message: 'Devices fetched successfully',
      data,
    });
  });

  const update = asyncHandler(async (req, res) => {
    const data = await devicesService.updateDevice({
      userId: req.user.id,
      expectedRole,
      deviceId: req.params.deviceId,
      biometricEnabled: req.body.biometricEnabled,
      deviceName: req.body.deviceName,
      platform: req.body.platform,
      publicKey: req.body.publicKey,
      context: buildRequestContext(req),
    });

    res.json({
      success: true,
      message: 'Device updated successfully',
      data,
    });
  });

  const revoke = asyncHandler(async (req, res) => {
    const data = await devicesService.revokeDevice({
      userId: req.user.id,
      expectedRole,
      deviceId: req.params.deviceId,
    });

    res.json({
      success: true,
      message: 'Device revoked successfully',
      data,
    });
  });

  const createChallenge = asyncHandler(async (req, res) => {
    const { deviceId } = req.body;

    if (!deviceId) {
      throw new AppError('deviceId is required', 400);
    }

    const data = await devicesService.createChallenge({
      deviceId,
      expectedRole,
    });

    res.json({
      success: true,
      message: 'Biometric challenge created',
      data,
    });
  });

  const biometricLogin = asyncHandler(async (req, res) => {
    const { deviceId, challenge, signature, refreshToken, pushToken } = req.body;

    if (!deviceId) {
      throw new AppError('deviceId is required', 400);
    }

    const data = await devicesService.biometricLogin({
      expectedRole,
      deviceId,
      challenge,
      signature,
      refreshToken,
      context: buildRequestContext(req),
    });

    if (pushToken) {
      data.push = await pushService.registerPushToken({
        userId: data.user.id,
        token: pushToken,
      });
    }

    res.json({
      success: true,
      message: 'Biometric login successful',
      data,
    });
  });

  return {
    register,
    list,
    update,
    revoke,
    createChallenge,
    biometricLogin,
  };
}

module.exports = {
  createDevicesController,
};
