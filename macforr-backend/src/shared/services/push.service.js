const db = require('../../config/db');
const AppError = require('../errors/AppError');
const firebase = require('../integrations/firebase/firebase.client');

const PLATFORMS = new Set(['ios', 'android', 'web']);
const APP_TYPES = new Set(['corporate', 'investor']);

function normalizeToken(token) {
  const value = String(token || '').trim();
  if (value.length < 20 || value.length > 4096) {
    throw new AppError('fcm_token is invalid', 400);
  }
  return value;
}

function normalizePlatform(platform) {
  const value = String(platform || '').trim().toLowerCase();
  if (!PLATFORMS.has(value)) {
    throw new AppError('platform must be android, ios, or web', 400);
  }
  return value;
}

function normalizeDeviceId(deviceId) {
  const value = String(deviceId || '').trim();
  if (!value || value.length < 4 || value.length > 128) {
    throw new AppError('device_id must be 4–128 characters', 400);
  }
  return value;
}

function normalizeAppType(appType) {
  const value = String(appType || '').trim().toLowerCase();
  if (!APP_TYPES.has(value)) {
    throw new AppError('app_type must be corporate or investor', 400);
  }
  return value;
}

function stringifyData(data) {
  const out = {};
  Object.entries(data || {}).forEach(([key, value]) => {
    if (value == null || value === '') return;
    out[key] = typeof value === 'string' ? value : JSON.stringify(value);
  });
  return out;
}

async function registerPushToken({ userId, token, platform, deviceId, appType }) {
  const cleanToken = normalizeToken(token);
  const cleanPlatform = normalizePlatform(platform);
  const cleanDeviceId = normalizeDeviceId(deviceId);
  const cleanAppType = normalizeAppType(appType);

  const byDevice = await db('user_push_tokens')
    .where({ user_id: userId, device_id: cleanDeviceId, app_type: cleanAppType })
    .whereNull('deleted_at')
    .first();

  if (byDevice) {
    await db('user_push_tokens').where({ id: byDevice.id }).update({
      token: cleanToken,
      platform: cleanPlatform,
      deleted_at: null,
      updated_at: db.fn.now(),
    });
  } else {
    const byToken = await db('user_push_tokens').where({ token: cleanToken }).first();
    if (byToken) {
      await db('user_push_tokens').where({ id: byToken.id }).update({
        user_id: userId,
        platform: cleanPlatform,
        device_id: cleanDeviceId,
        app_type: cleanAppType,
        deleted_at: null,
        updated_at: db.fn.now(),
      });
    } else {
      await db('user_push_tokens').insert({
        user_id: userId,
        token: cleanToken,
        platform: cleanPlatform,
        device_id: cleanDeviceId,
        app_type: cleanAppType,
        created_at: db.fn.now(),
        updated_at: db.fn.now(),
      });
    }
  }

  return {
    fcmTokenSaved: true,
    platform: cleanPlatform,
    deviceId: cleanDeviceId,
    appType: cleanAppType,
    pushConfigured: firebase.isConfigured(),
  };
}

async function removePushToken({ userId, token, deviceId, appType }) {
  const cleanAppType = appType ? normalizeAppType(appType) : null;
  const query = db('user_push_tokens')
    .where({ user_id: userId })
    .whereNull('deleted_at');

  if (cleanAppType) {
    query.andWhere({ app_type: cleanAppType });
  }

  if (token) {
    query.andWhere({ token: normalizeToken(token) });
  } else if (deviceId) {
    query.andWhere({ device_id: normalizeDeviceId(deviceId) });
  } else {
    throw new AppError('fcm_token or device_id is required', 400);
  }

  const updated = await query.update({
    deleted_at: db.fn.now(),
    updated_at: db.fn.now(),
  });

  return { removed: updated > 0 };
}

async function notifyUser({ userId, title, body, data, appType }) {
  const query = db('user_push_tokens')
    .where({ user_id: userId })
    .whereNull('deleted_at');

  if (appType) {
    query.andWhere({ app_type: normalizeAppType(appType) });
  }

  const rows = await query.select('token');
  const tokens = rows.map((row) => row.token).filter(Boolean);
  if (!tokens.length || !firebase.isConfigured()) {
    return { sent: 0, skipped: true };
  }

  const result = await firebase.sendMulticast({
    tokens,
    title,
    body,
    data: stringifyData(data),
  });

  if (result.invalidTokens.length) {
    await db('user_push_tokens')
      .whereIn('token', result.invalidTokens)
      .whereNull('deleted_at')
      .update({
        deleted_at: db.fn.now(),
        updated_at: db.fn.now(),
      });
  }

  return result;
}

module.exports = {
  registerPushToken,
  removePushToken,
  notifyUser,
};
