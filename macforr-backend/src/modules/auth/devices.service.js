const crypto = require('crypto');
const db = require('../../config/db');
const AppError = require('../../shared/errors/AppError');
const authService = require('./auth.service');

const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const ALLOWED_PLATFORMS = new Set(['ios', 'android', 'web']);

function normalizeDeviceId(deviceId) {
  const value = String(deviceId || '').trim();
  if (!value || value.length < 8 || value.length > 128) {
    throw new AppError('deviceId must be 8–128 characters', 400);
  }
  return value;
}

function normalizePlatform(platform) {
  if (platform == null || platform === '') return null;
  const value = String(platform).trim().toLowerCase();
  if (!ALLOWED_PLATFORMS.has(value)) {
    throw new AppError('platform must be ios, android, or web', 400);
  }
  return value;
}

function formatDevice(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    deviceId: row.device_id,
    deviceName: row.device_name || null,
    platform: row.platform || null,
    biometricEnabled: Boolean(row.biometric_enabled),
    hasPublicKey: Boolean(row.public_key),
    status: row.status,
    lastUsedAt: row.last_used_at || null,
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null,
  };
}

async function getActiveUser(userId, expectedRole) {
  const user = await db('users')
    .where({ id: userId })
    .whereNull('deleted_at')
    .first();

  if (!user || (user.status && user.status !== 'active')) {
    throw new AppError('User account is not active', 403);
  }

  if (expectedRole && user.role !== expectedRole) {
    throw new AppError('Access denied for this app', 403);
  }

  return user;
}

async function findDevice(userId, deviceId, { includeRevoked = false } = {}) {
  const query = db('user_devices')
    .where({ user_id: userId, device_id: deviceId })
    .whereNull('deleted_at');

  if (!includeRevoked) {
    query.andWhere({ status: 'active' });
  }

  return query.first();
}

/**
 * Register / upsert a device for biometric login.
 * Call after successful MPIN/OTP login while access token is valid.
 */
async function registerDevice({
  userId,
  expectedRole,
  deviceId,
  deviceName,
  platform,
  publicKey,
  biometricEnabled = true,
  context = {},
}) {
  const user = await getActiveUser(userId, expectedRole);
  const normalizedDeviceId = normalizeDeviceId(deviceId);
  const normalizedPlatform = normalizePlatform(platform);
  const enabled = biometricEnabled !== false;

  let normalizedPublicKey = null;
  if (publicKey != null && String(publicKey).trim()) {
    normalizedPublicKey = String(publicKey).trim();
    try {
      crypto.createPublicKey(normalizedPublicKey);
    } catch (error) {
      throw new AppError('publicKey is invalid (expect PEM / SPKI)', 400);
    }
  }

  const existing = await db('user_devices')
    .where({ user_id: user.id, device_id: normalizedDeviceId })
    .whereNull('deleted_at')
    .first();

  const payload = {
    device_name: deviceName ? String(deviceName).trim().slice(0, 255) : null,
    platform: normalizedPlatform,
    public_key: normalizedPublicKey,
    biometric_enabled: enabled,
    status: 'active',
    ip_address: context.ipAddress || null,
    user_agent: context.userAgent || null,
    last_used_at: db.fn.now(),
    updated_at: db.fn.now(),
    deleted_at: null,
    challenge_nonce: null,
    challenge_expires_at: null,
  };

  if (existing) {
    await db('user_devices').where({ id: existing.id }).update(payload);
  } else {
    await db('user_devices').insert({
      user_id: user.id,
      device_id: normalizedDeviceId,
      ...payload,
      created_at: db.fn.now(),
    });
  }

  const device = await findDevice(user.id, normalizedDeviceId);
  return formatDevice(device);
}

async function listDevices({ userId, expectedRole }) {
  const user = await getActiveUser(userId, expectedRole);
  const rows = await db('user_devices')
    .where({ user_id: user.id })
    .whereNull('deleted_at')
    .where({ status: 'active' })
    .orderBy('updated_at', 'desc');

  return rows.map(formatDevice);
}

async function updateDevice({
  userId,
  expectedRole,
  deviceId,
  biometricEnabled,
  deviceName,
  platform,
  publicKey,
  context = {},
}) {
  const user = await getActiveUser(userId, expectedRole);
  const normalizedDeviceId = normalizeDeviceId(deviceId);
  const device = await findDevice(user.id, normalizedDeviceId);

  if (!device) {
    throw new AppError('Device not found', 404);
  }

  const updates = {
    updated_at: db.fn.now(),
    ip_address: context.ipAddress || device.ip_address,
    user_agent: context.userAgent || device.user_agent,
  };

  if (typeof biometricEnabled === 'boolean') {
    updates.biometric_enabled = biometricEnabled;
  }
  if (deviceName !== undefined) {
    updates.device_name = deviceName
      ? String(deviceName).trim().slice(0, 255)
      : null;
  }
  if (platform !== undefined) {
    updates.platform = normalizePlatform(platform);
  }
  if (publicKey !== undefined) {
    if (publicKey == null || publicKey === '') {
      updates.public_key = null;
    } else {
      const key = String(publicKey).trim();
      try {
        crypto.createPublicKey(key);
      } catch (error) {
        throw new AppError('publicKey is invalid (expect PEM / SPKI)', 400);
      }
      updates.public_key = key;
    }
  }

  await db('user_devices').where({ id: device.id }).update(updates);
  const updated = await findDevice(user.id, normalizedDeviceId);
  return formatDevice(updated);
}

async function revokeDevice({ userId, expectedRole, deviceId }) {
  const user = await getActiveUser(userId, expectedRole);
  const normalizedDeviceId = normalizeDeviceId(deviceId);
  const device = await findDevice(user.id, normalizedDeviceId, {
    includeRevoked: true,
  });

  if (!device || device.status === 'revoked') {
    throw new AppError('Device not found', 404);
  }

  await db('user_devices')
    .where({ id: device.id })
    .update({
      status: 'revoked',
      biometric_enabled: false,
      challenge_nonce: null,
      challenge_expires_at: null,
      deleted_at: db.fn.now(),
      updated_at: db.fn.now(),
    });

  return {
    deviceId: normalizedDeviceId,
    revoked: true,
  };
}

/**
 * Issue a short-lived challenge for biometric (signed) login.
 */
async function createChallenge({ deviceId, expectedRole }) {
  const normalizedDeviceId = normalizeDeviceId(deviceId);

  const device = await db('user_devices')
    .where({ device_id: normalizedDeviceId, status: 'active' })
    .whereNull('deleted_at')
    .first();

  if (!device || !device.biometric_enabled) {
    throw new AppError('Biometric login is not enabled for this device', 401);
  }

  if (!device.public_key) {
    throw new AppError(
      'Device has no publicKey. Re-register with publicKey or use refreshToken biometric login.',
      400
    );
  }

  await getActiveUser(device.user_id, expectedRole);

  const challenge = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + CHALLENGE_TTL_MS);

  await db('user_devices')
    .where({ id: device.id })
    .update({
      challenge_nonce: challenge,
      challenge_expires_at: expiresAt,
      updated_at: db.fn.now(),
    });

  return {
    deviceId: normalizedDeviceId,
    challenge,
    expiresAt: expiresAt.toISOString(),
    algorithm: 'RSA-SHA256 or ECDSA (matching your publicKey)',
  };
}

function verifySignature({ publicKey, challenge, signature }) {
  const signatureBuf = Buffer.from(String(signature), 'base64');
  const challengeBuf = Buffer.from(String(challenge), 'utf8');

  try {
    const keyObject = crypto.createPublicKey(publicKey);
    const ok = crypto.verify(null, challengeBuf, keyObject, signatureBuf);
    if (ok) return true;
  } catch (error) {
    // fall through to SHA256 verify for RSA keys
  }

  try {
    return crypto.verify(
      'SHA256',
      challengeBuf,
      crypto.createPublicKey(publicKey),
      signatureBuf
    );
  } catch (error) {
    return false;
  }
}

/**
 * Biometric login:
 * 1) Preferred: deviceId + challenge + signature (publicKey registered)
 * 2) Fallback: deviceId + refreshToken (token unlocked from secure store via biometrics)
 */
async function biometricLogin({
  expectedRole,
  deviceId,
  challenge,
  signature,
  refreshToken,
  context = {},
}) {
  const normalizedDeviceId = normalizeDeviceId(deviceId);

  const device = await db('user_devices')
    .where({ device_id: normalizedDeviceId, status: 'active' })
    .whereNull('deleted_at')
    .first();

  if (!device || !device.biometric_enabled) {
    throw new AppError('Biometric login is not enabled for this device', 401);
  }

  const user = await getActiveUser(device.user_id, expectedRole);

  const deviceContext = {
    ...context,
    deviceName: context.deviceName || device.device_name || null,
  };

  let session;

  if (challenge && signature) {
    if (
      !device.challenge_nonce ||
      !device.challenge_expires_at ||
      device.challenge_nonce !== challenge ||
      new Date(device.challenge_expires_at) < new Date()
    ) {
      throw new AppError('Challenge expired or invalid. Request a new challenge.', 401);
    }

    if (!device.public_key) {
      throw new AppError('Device publicKey missing', 401);
    }

    const valid = verifySignature({
      publicKey: device.public_key,
      challenge,
      signature,
    });

    if (!valid) {
      throw new AppError('Invalid biometric signature', 401);
    }

    await db('user_devices')
      .where({ id: device.id })
      .update({
        challenge_nonce: null,
        challenge_expires_at: null,
        last_used_at: db.fn.now(),
        updated_at: db.fn.now(),
        ip_address: deviceContext.ipAddress || device.ip_address,
        user_agent: deviceContext.userAgent || device.user_agent,
      });

    session = await authService.issueUserSession(user, deviceContext);
  } else if (refreshToken) {
    session = await authService.refreshSession({
      refreshToken,
      context: deviceContext,
    });

    if (Number(session.user.id) !== Number(user.id)) {
      throw new AppError('Refresh token does not belong to this device user', 401);
    }

    await db('user_devices')
      .where({ id: device.id })
      .update({
        last_used_at: db.fn.now(),
        updated_at: db.fn.now(),
        ip_address: deviceContext.ipAddress || device.ip_address,
        user_agent: deviceContext.userAgent || device.user_agent,
      });
  } else {
    throw new AppError(
      'Provide (challenge + signature) or refreshToken for biometric login',
      400
    );
  }

  return {
    ...session,
    device: formatDevice({
      ...device,
      last_used_at: new Date(),
      biometric_enabled: true,
      status: 'active',
    }),
  };
}

module.exports = {
  biometricLogin,
  createChallenge,
  listDevices,
  registerDevice,
  revokeDevice,
  updateDevice,
};
