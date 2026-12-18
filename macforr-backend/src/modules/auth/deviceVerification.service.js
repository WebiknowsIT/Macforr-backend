const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../../config/db');
const AppError = require('../../shared/errors/AppError');
const { createAuditLog } = require('../../shared/utils/auditLogger');
const emailService = require('../../shared/services/email.service');
const smsService = require('../../shared/services/sms.service');
const pushService = require('../../shared/services/push.service');
const {
  isAuthDevBypassEnabled,
  matchesDevOtp,
  resolveOtpToIssue,
  getDevOtp,
} = require('../../shared/utils/authDevBypass');

const OTP_PURPOSE = 'new_device_login';
const TOKEN_TYPE = 'device_verification';
const OTP_EXPIRY_MINUTES = Number(process.env.OTP_EXPIRES_MINUTES || 10);
const TOKEN_EXPIRES_IN = process.env.DEVICE_VERIFICATION_TOKEN_EXPIRES_IN || '15m';
const MAX_OTP_ATTEMPTS = 5;
const RESEND_COOLDOWN_SECONDS = 30;
const ROLES = ['investor', 'corporate'];

function isEnabled() {
  const value = String(process.env.DEVICE_VERIFICATION ?? 'true').trim().toLowerCase();
  return !['0', 'false', 'no', 'off'].includes(value);
}

function tokenSecret() {
  return process.env.ACCESS_TOKEN_SECRET || process.env.JWT_SECRET;
}

function readDevice(context = {}) {
  const deviceId = String(context.deviceId || '').trim();
  return {
    deviceId,
    deviceName: context.deviceName ? String(context.deviceName).trim().slice(0, 255) : null,
    platform: context.platform ? String(context.platform).trim().toLowerCase().slice(0, 32) : null,
  };
}

function assertDeviceId(deviceId) {
  if (!deviceId) {
    throw new AppError('Device id is required. Send the X-Device-Id header.', 400);
  }
  if (deviceId.length < 6 || deviceId.length > 128) {
    throw new AppError('X-Device-Id must be 6–128 characters', 400);
  }
}

function maskEmail(email) {
  const [local, domain] = String(email || '').split('@');
  if (!local || !domain) return null;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

function deviceLabel({ deviceName, platform }) {
  return deviceName || (platform ? `${platform} device` : 'a new device');
}

async function trustDevice({ userId, device, context }) {
  const existing = await db('user_trusted_devices')
    .where({ user_id: userId, device_id: device.deviceId })
    .first();

  const payload = {
    device_name: device.deviceName,
    platform: device.platform,
    ip_address: context.ipAddress || null,
    user_agent: context.userAgent || null,
    trusted_at: db.fn.now(),
    last_login_at: db.fn.now(),
    revoked_at: null,
    updated_at: db.fn.now(),
  };

  if (existing) {
    await db('user_trusted_devices').where({ id: existing.id }).update(payload);
  } else {
    await db('user_trusted_devices').insert({
      user_id: userId,
      device_id: device.deviceId,
      ...payload,
      created_at: db.fn.now(),
    });
  }
}

function resolveDeviceOtpChannel(user) {
  const email = String(user.email || '').trim().toLowerCase();
  const phone = String(user.phone || '').replace(/\D/g, '');
  const emailOk =
    email.includes('@') &&
    !/@signup\.macforr\.local$/i.test(email) &&
    !/@import\.macforr\.local$/i.test(email);

  if (emailOk) {
    return { channel: 'email', identifier: email, maskedDestination: maskEmail(email) };
  }
  if (phone.length >= 6) {
    const masked = `${'*'.repeat(Math.max(phone.length - 4, 0))}${phone.slice(-4)}`;
    return { channel: 'phone', identifier: phone, maskedDestination: masked };
  }
  return null;
}

async function issueDeviceOtp(user) {
  const destination = resolveDeviceOtpChannel(user);
  if (!destination) {
    throw new AppError('No email or mobile on this account to verify the new device', 400);
  }

  const otp = resolveOtpToIssue();
  const hashedOtp = await bcrypt.hash(otp, 10);
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

  await db.transaction(async (trx) => {
    await trx('auth_otps')
      .where({ user_id: user.id, purpose: OTP_PURPOSE })
      .whereNull('used_at')
      .del();

    await trx('auth_otps').insert({
      user_id: user.id,
      purpose: OTP_PURPOSE,
      channel: destination.channel,
      identifier: destination.identifier,
      otp: hashedOtp,
      expires_at: expiresAt,
    });
  });

  if (destination.channel === 'email') {
    await emailService.sendOtpEmail({
      to: destination.identifier,
      otp,
      purpose: OTP_PURPOSE,
      expiresInMinutes: OTP_EXPIRY_MINUTES,
    });
  } else if (destination.channel === 'phone') {
    await smsService.sendOtpSms({
      to: destination.identifier,
      otp,
      purpose: OTP_PURPOSE,
    });
  }

  return { otp, expiresAt, ...destination };
}

function buildVerificationResponse({ user, device, otp, expiresAt, channel, maskedDestination }) {
  const verificationToken = jwt.sign(
    {
      id: user.id,
      role: user.role,
      deviceId: device.deviceId,
      deviceName: device.deviceName,
      platform: device.platform,
      type: TOKEN_TYPE,
    },
    tokenSecret(),
    { expiresIn: TOKEN_EXPIRES_IN }
  );

  const response = {
    verificationRequired: true,
    verificationToken,
    channel: channel || 'email',
    maskedEmail: channel === 'email' ? maskedDestination || maskEmail(user.email) : null,
    maskedPhone: channel === 'phone' ? maskedDestination : null,
    maskedDestination: maskedDestination || null,
    expiresAt,
    deviceId: device.deviceId,
  };

  if (process.env.NODE_ENV !== 'production' || isAuthDevBypassEnabled()) {
    response.otp = otp;
  }
  if (isAuthDevBypassEnabled()) {
    response.devBypass = true;
    response.devOtpHint = getDevOtp();
  }

  return response;
}

/**
 * Returns null when the device may sign in now, or a verification payload when an OTP is needed.
 * The first device a user ever signs in from is trusted automatically.
 */
async function evaluateLoginDevice({ user, context }) {
  if (!isEnabled()) return null;

  const device = readDevice(context);
  assertDeviceId(device.deviceId);

  const known = await db('user_trusted_devices')
    .where({ user_id: user.id, device_id: device.deviceId })
    .whereNull('revoked_at')
    .first();

  if (known) {
    await db('user_trusted_devices').where({ id: known.id }).update({
      device_name: device.deviceName || known.device_name,
      platform: device.platform || known.platform,
      ip_address: context.ipAddress || known.ip_address,
      user_agent: context.userAgent || known.user_agent,
      last_login_at: db.fn.now(),
      updated_at: db.fn.now(),
    });
    return null;
  }

  const everTrusted = await db('user_trusted_devices')
    .where({ user_id: user.id })
    .count('* as count')
    .first();

  if (Number(everTrusted?.count || 0) === 0) {
    await trustDevice({ userId: user.id, device, context });
    return null;
  }

  const issued = await issueDeviceOtp(user);

  await createAuditLog({
    userId: user.id,
    userRole: user.role,
    module: 'auth',
    action: 'login',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    meta: {
      stage: 'new_device_otp_sent',
      deviceId: device.deviceId,
      deviceName: device.deviceName,
      channel: issued.channel,
    },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return buildVerificationResponse({
    user,
    device,
    otp: issued.otp,
    expiresAt: issued.expiresAt,
    channel: issued.channel,
    maskedDestination: issued.maskedDestination,
  });
}

function readVerificationToken(verificationToken, role) {
  if (!verificationToken) {
    throw new AppError('verificationToken is required', 400);
  }

  let decoded;
  try {
    decoded = jwt.verify(verificationToken, tokenSecret());
  } catch (error) {
    throw new AppError('Verification expired. Please log in again.', 401);
  }

  if (decoded.type !== TOKEN_TYPE || decoded.role !== role) {
    throw new AppError('Invalid verification token', 401);
  }

  return decoded;
}

async function loadActiveUser(userId, role) {
  const user = await db('users').where({ id: userId, role }).whereNull('deleted_at').first();
  if (!user) {
    throw new AppError('User not found', 404);
  }
  if (user.status && user.status !== 'active') {
    throw new AppError('User account is not active', 403);
  }
  return user;
}

async function notifyNewDeviceSignIn({ user, device }) {
  const title = 'New device signed in';
  const message = `Your account was signed in on ${deviceLabel(device)}. If this wasn't you, reset your M-PIN.`;

  const inserted = await db('notifications')
    .insert({
      user_id: user.id,
      type: 'system',
      reference_id: user.id,
      title,
      message,
      is_read: false,
      is_sent: true,
      meta: {
        kind: 'new_device_login',
        deviceId: device.deviceId,
        deviceName: device.deviceName,
        platform: device.platform,
      },
      created_at: db.fn.now(),
      updated_at: db.fn.now(),
    })
    .returning('id');

  const notificationId = inserted?.[0]?.id ?? inserted?.[0] ?? null;

  pushService
    .notifyUser({
      userId: user.id,
      appType: user.role,
      title,
      body: message,
      data: {
        kind: 'new_device_login',
        notificationId: notificationId != null ? String(notificationId) : '',
        deviceId: device.deviceId,
      },
    })
    .catch((error) => {
      console.error('New device push failed:', error.message);
    });
}

async function verifyLoginDevice({ verificationToken, otp, role, context = {} }) {
  if (!ROLES.includes(role)) {
    throw new AppError('Role must be investor or corporate', 400);
  }
  if (!otp) {
    throw new AppError('otp is required', 400);
  }

  const decoded = readVerificationToken(verificationToken, role);
  const user = await loadActiveUser(decoded.id, role);
  const device = {
    deviceId: decoded.deviceId,
    deviceName: decoded.deviceName || null,
    platform: decoded.platform || null,
  };

  const requestDeviceId = String(context.deviceId || '').trim();
  if (requestDeviceId && requestDeviceId !== device.deviceId) {
    throw new AppError('This verification belongs to a different device', 401);
  }

  const otpRecord = await db('auth_otps')
    .where({ user_id: user.id, purpose: OTP_PURPOSE })
    .whereNull('used_at')
    .orderBy('id', 'desc')
    .first();

  const isDevOtp = matchesDevOtp(otp);

  if (!otpRecord && !isDevOtp) {
    throw new AppError('OTP not found. Please request a new OTP', 404);
  }
  if (otpRecord && !isDevOtp) {
    if (new Date(otpRecord.expires_at) < new Date()) {
      throw new AppError('OTP has expired. Please request a new OTP', 400);
    }
    if (Number(otpRecord.attempt_count || 0) >= MAX_OTP_ATTEMPTS) {
      throw new AppError('Too many wrong attempts. Please request a new OTP', 429);
    }
  }

  const isOtpValid =
    isDevOtp || (otpRecord ? await bcrypt.compare(String(otp), otpRecord.otp) : false);

  if (!isOtpValid) {
    if (otpRecord) {
      await db('auth_otps')
        .where({ id: otpRecord.id })
        .update({
          attempt_count: Number(otpRecord.attempt_count || 0) + 1,
          updated_at: db.fn.now(),
        });
    }

    await createAuditLog({
      userId: user.id,
      userRole: user.role,
      module: 'auth',
      action: 'login',
      status: 'failed',
      referenceId: user.id,
      referenceType: 'user',
      meta: { reason: 'invalid_otp', stage: 'new_device_verify', deviceId: device.deviceId },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    throw new AppError('Invalid OTP', 401);
  }

  if (otpRecord) {
    await db('auth_otps')
      .where({ id: otpRecord.id })
      .update({ used_at: db.fn.now(), updated_at: db.fn.now() });
  }

  await notifyNewDeviceSignIn({ user, device }).catch((error) => {
    console.error('New device notification failed:', error.message);
  });

  await trustDevice({ userId: user.id, device, context });

  const authService = require('./auth.service');
  const session = await authService.issueUserSession(user, {
    ...context,
    deviceId: device.deviceId,
    deviceName: device.deviceName || context.deviceName || null,
  });

  await createAuditLog({
    userId: user.id,
    userRole: user.role,
    module: 'auth',
    action: 'login',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    meta: { stage: 'new_device_verified', deviceId: device.deviceId, deviceName: device.deviceName },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return session;
}

async function resendLoginDeviceOtp({ verificationToken, role }) {
  if (!ROLES.includes(role)) {
    throw new AppError('Role must be investor or corporate', 400);
  }

  const decoded = readVerificationToken(verificationToken, role);
  const user = await loadActiveUser(decoded.id, role);

  const last = await db('auth_otps')
    .where({ user_id: user.id, purpose: OTP_PURPOSE })
    .orderBy('id', 'desc')
    .first();

  if (last?.created_at) {
    const waitMs = RESEND_COOLDOWN_SECONDS * 1000 - (Date.now() - new Date(last.created_at).getTime());
    if (waitMs > 0) {
      throw new AppError(`Please wait ${Math.ceil(waitMs / 1000)} seconds before requesting a new OTP`, 429);
    }
  }

  const issued = await issueDeviceOtp(user);
  return buildVerificationResponse({
    user,
    device: {
      deviceId: decoded.deviceId,
      deviceName: decoded.deviceName || null,
      platform: decoded.platform || null,
    },
    otp: issued.otp,
    expiresAt: issued.expiresAt,
    channel: issued.channel,
    maskedDestination: issued.maskedDestination,
  });
}

async function revokeTrustedDevices(userId) {
  if (!(await db.schema.hasTable('user_trusted_devices'))) return;
  await db('user_trusted_devices')
    .where({ user_id: userId })
    .whereNull('revoked_at')
    .update({ revoked_at: db.fn.now(), updated_at: db.fn.now() });
}

/** Trust the current device without OTP (used after account activation). */
async function trustCurrentDevice({ userId, context = {} }) {
  if (!isEnabled()) return null;
  const device = readDevice(context);
  assertDeviceId(device.deviceId);
  await trustDevice({ userId, device, context });
  return device;
}

module.exports = {
  isEnabled,
  evaluateLoginDevice,
  trustCurrentDevice,
  verifyLoginDevice,
  resendLoginDeviceOtp,
  revokeTrustedDevices,
};
