const bcrypt = require('bcrypt');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const db = require('../../config/db');
const AppError = require('../../shared/errors/AppError');
const { createAuditLog } = require('../../shared/utils/auditLogger');
const {
  buildUniqueReferralCode,
  createReferralLink,
  findReferrerByCode,
} = require('../../shared/services/referral.service');
const emailService = require('../../shared/services/email.service');
const smsService = require('../../shared/services/sms.service');
const surepassService = require('../../shared/services/surepass.service');
const deviceVerificationService = require('./deviceVerification.service');
const { validateMpin, validateMpinPair } = require('../../shared/utils/mpin');
const {
  isAuthDevBypassEnabled,
  matchesDevOtp,
  matchesDevMpin,
  resolveOtpToIssue,
  getDevOtp,
} = require('../../shared/utils/authDevBypass');

const OTP_ROLES = ['investor', 'corporate'];
const OTP_EXPIRY_MINUTES = Number(process.env.OTP_EXPIRES_MINUTES || 10);
const ACCESS_TOKEN_EXPIRES_IN = process.env.ACCESS_TOKEN_EXPIRES_IN || '15m';
const REFRESH_TOKEN_EXPIRES_IN = process.env.REFRESH_TOKEN_EXPIRES_IN || '7d';

function isEmail(identifier) {
  return String(identifier || '').includes('@');
}

function isGstin(identifier) {
  return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/i.test(
    String(identifier || '').trim()
  );
}

function normalizeGstin(identifier) {
  return String(identifier || '').trim().toUpperCase();
}

function maskEmail(email) {
  const [local, domain] = String(email || '').split('@');
  if (!local || !domain) return null;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

function maskPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 4) return null;
  return `${'*'.repeat(Math.max(digits.length - 4, 0))}${digits.slice(-4)}`;
}

/** Real email on the account (bulk-import / unfinished-signup placeholders excluded). */
function getUsableEmail(user) {
  const email = String(user?.email || '').trim().toLowerCase();
  if (!email || !email.includes('@') || /@(import|signup)\.macforr\.local$/i.test(email)) {
    return null;
  }
  return email;
}

function getUsablePhone(user) {
  const phone = String(user?.phone || '').replace(/\D/g, '');
  return phone.length >= 6 ? phone : null;
}

/** SMS OTP reaches Indian numbers only. */
function canReceiveSmsOtp(user) {
  const isd = String(user?.phone_isd_code || '+91').replace(/\D/g, '');
  return Boolean(getUsablePhone(user)) && (!isd || isd === '91');
}

function getActivationChannels(user) {
  const channels = [];
  if (getUsableEmail(user)) channels.push('email');
  if (canReceiveSmsOtp(user)) channels.push('mobile');
  return channels;
}

async function findUserByGstin(gstin, role = 'corporate') {
  const corporate = await db('corporates')
    .whereNull('deleted_at')
    .whereRaw('UPPER(gstin) = ?', [normalizeGstin(gstin)])
    .first();
  if (!corporate) return null;

  const user = await db('users')
    .where({ id: corporate.user_id, role })
    .whereNull('deleted_at')
    .first();

  return user || null;
}

function normalizeIdentifier(identifier) {
  return String(identifier || '').trim().toLowerCase();
}

function normalizePhoneDigits(identifier) {
  return String(identifier || '').replace(/\D/g, '');
}

function buildPhoneCandidates(identifier) {
  const digits = normalizePhoneDigits(identifier);
  if (!digits) {
    return [];
  }

  const candidates = [digits];

  // Stored phones are usually local digits (e.g. 9876543210); accept +91 / 91 prefixed input.
  if (digits.length > 10) {
    candidates.push(digits.slice(-10));
  }

  if (digits.length === 12 && digits.startsWith('91')) {
    candidates.push(digits.slice(2));
  }

  return [...new Set(candidates.filter(Boolean))];
}

function resolveLoginLookup(identifier) {
  const raw = String(identifier || '').trim();

  if (!raw) {
    return null;
  }

  if (isEmail(raw)) {
    return {
      column: 'email',
      values: [normalizeIdentifier(raw)],
    };
  }

  const phoneCandidates = buildPhoneCandidates(raw);
  if (!phoneCandidates.length) {
    return null;
  }

  return {
    column: 'phone',
    values: phoneCandidates,
  };
}

function buildAccessToken(user) {
  return jwt.sign(
    {
      id: user.id,
      role: user.role,
      email: user.email,
      phone: user.phone,
      tokenVersion: user.token_version || 0,
      type: 'access',
    },
    process.env.ACCESS_TOKEN_SECRET || process.env.JWT_SECRET,
    {
      expiresIn: ACCESS_TOKEN_EXPIRES_IN,
    }
  );
}

function buildRefreshToken(user) {
  return jwt.sign(
    {
      id: user.id,
      role: user.role,
      tokenVersion: user.token_version || 0,
      type: 'refresh',
    },
    process.env.REFRESH_TOKEN_SECRET || process.env.JWT_SECRET,
    {
      expiresIn: REFRESH_TOKEN_EXPIRES_IN,
    }
  );
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

async function persistRefreshToken({ user, refreshToken, context }) {
  const decodedRefreshToken = jwt.decode(refreshToken);
  const tokenHash = hashToken(refreshToken);

  await db('auth_refresh_tokens').insert({
    user_id: user.id,
    token_hash: tokenHash,
    expires_at: decodedRefreshToken && decodedRefreshToken.exp
      ? new Date(decodedRefreshToken.exp * 1000)
      : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    device_name: context.deviceName || null,
    device_id: context.deviceId ? String(context.deviceId).trim().slice(0, 128) : null,
    ip_address: context.ipAddress || null,
    user_agent: context.userAgent || null,
  });
}

async function createSession(user, context, extraUserData = {}) {
  const accessToken = buildAccessToken(user);
  const refreshToken = buildRefreshToken(user);

  await persistRefreshToken({
    user,
    refreshToken,
    context,
  });

  return {
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      status: user.status,
      referralCode: user.referral_code || null,
      referredByUserId: user.referred_by_user_id || null,
      mustChangeMpin: Boolean(user.mpin_change_required),
      ...extraUserData,
    },
    mustChangeMpin: Boolean(user.mpin_change_required),
  };
}

/** Logged-in M-PIN change. Clears the "must change" flag set for admin-imported accounts. */
async function changeMpin({ userId, currentMpin, newMpin, confirmMpin, context = {} }) {
  const user = await db('users').where({ id: userId }).whereNull('deleted_at').first();
  if (!user) {
    throw new AppError('User not found', 404);
  }

  const current = validateMpin(currentMpin);
  const currentValid =
    matchesDevMpin(current) || (user.mpin_hash ? await bcrypt.compare(current, user.mpin_hash) : false);
  if (!currentValid) {
    throw new AppError('Current M-PIN is incorrect', 401);
  }

  const next = validateMpinPair(newMpin, confirmMpin);
  if (next === current) {
    throw new AppError('New M-PIN must be different from the current M-PIN', 400);
  }

  await db('users')
    .where({ id: user.id })
    .update({
      mpin_hash: await bcrypt.hash(next, 10),
      mpin_set_at: db.fn.now(),
      mpin_change_required: false,
      updated_at: db.fn.now(),
    });

  await createAuditLog({
    userId: user.id,
    userRole: user.role,
    module: 'auth',
    action: 'update',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    meta: { stage: 'mpin_changed', wasRequired: Boolean(user.mpin_change_required) },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return { mpinChanged: true, mustChangeMpin: false };
}

function applyIdentifierLookup(query, lookup) {
  if (lookup.column === 'email') {
    // Case-insensitive so login works after contact email updates.
    return query.whereRaw('LOWER(email) = ?', [lookup.values[0]]);
  }

  if (lookup.values.length === 1) {
    return query.where(lookup.column, lookup.values[0]);
  }

  return query.whereIn(lookup.column, lookup.values);
}

async function findUserByIdentifier(identifier, roleFilter = []) {
  const lookup = resolveLoginLookup(identifier);

  if (!lookup) {
    return null;
  }

  const query = db('users').whereNull('deleted_at');
  applyIdentifierLookup(query, lookup);

  if (roleFilter.length > 0) {
    query.whereIn('role', roleFilter);
  }

  return query.first();
}

function canUsePasswordLogin(role) {
  return !OTP_ROLES.includes(role);
}

function generateInternalPassword() {
  return `sys_${Math.random().toString(36).slice(2)}_${Date.now()}`;
}

async function checkProfileStatus(user) {
  if (user.role === 'investor') {
    const investor = await db('investors')
      .where({ user_id: user.id })
      .whereNull('deleted_at')
      .first();

    if (!investor) {
      throw new AppError('Investor profile not found', 404);
    }

    if (investor.status && investor.status !== 'active') {
      throw new AppError('Investor account is not active', 403);
    }

    return {
      investorId: investor.id,
      pan: investor.pan || null,
      panType: investor.pan_type || null,
      cin: investor.cin || null,
      nextFlow: investor.pan_type || null,
    };
  }

  if (user.role === 'corporate') {
    const corporate = await db('corporates')
      .where({ user_id: user.id })
      .whereNull('deleted_at')
      .first();

    if (!corporate) {
      throw new AppError('Corporate profile not found', 404);
    }

    if (corporate.status && corporate.status !== 'active') {
      throw new AppError('Corporate account is not active', 403);
    }

    return {
      corporateId: corporate.id,
      companyName: corporate.company_name || null,
      kycStatus: corporate.kyc_status || null,
      stepCompleted: corporate.step_completed || 0,
    };
  }

  return {};
}

async function adminLogin({ identifier, password, context }) {
  const user = await findUserByIdentifier(identifier);

  if (!user) {
    await createAuditLog({
      userRole: 'admin',
      module: 'auth',
      action: 'login',
      status: 'failed',
      meta: { identifier: normalizeIdentifier(identifier), reason: 'user_not_found' },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    throw new AppError('Invalid credentials', 401);
  }

  if (!canUsePasswordLogin(user.role)) {
    await createAuditLog({
      userId: user.id,
      userRole: user.role,
      module: 'auth',
      action: 'login',
      status: 'failed',
      referenceId: user.id,
      referenceType: 'user',
      meta: { reason: 'otp_login_required' },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    throw new AppError('This user must login with OTP', 403);
  }

  if (user.status && user.status !== 'active') {
    await createAuditLog({
      userId: user.id,
      userRole: user.role,
      module: 'auth',
      action: 'login',
      status: 'failed',
      referenceId: user.id,
      referenceType: 'user',
      meta: { reason: 'inactive_user' },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    throw new AppError('User account is not active', 403);
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);

  if (!isPasswordValid) {
    await createAuditLog({
      userId: user.id,
      userRole: user.role,
      module: 'auth',
      action: 'login',
      status: 'failed',
      referenceId: user.id,
      referenceType: 'user',
      meta: { reason: 'invalid_password' },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    throw new AppError('Invalid credentials', 401);
  }

  const session = await createSession(user, context);

  await createAuditLog({
    userId: user.id,
    userRole: user.role,
    module: 'auth',
    action: 'login',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    meta: { loginType: 'password' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return session;
}

async function registerInvestor({ payload, context }) {
  const {
    name,
    email,
    phone,
    referralCode = null,
    firstName = null,
    middleName = null,
    lastName = null,
    dob = null,
    pan = null,
    aadhaar = null,
    riskProfile = null,
  } = payload;

  if (!name || !email || !phone) {
    throw new AppError('name, email and phone are required', 400);
  }

  const normalizedEmail = normalizeIdentifier(email);
  const normalizedPhone = normalizeIdentifier(phone);

  const existingUser = await db('users')
    .where('email', normalizedEmail)
    .orWhere('phone', normalizedPhone)
    .whereNull('deleted_at')
    .first();

  if (existingUser) {
    throw new AppError('User already exists with this email or phone', 409);
  }

  const randomPassword = generateInternalPassword();
  const hashedPassword = await bcrypt.hash(randomPassword, 10);

  const result = await db.transaction(async (trx) => {
    const ownReferralCode = await buildUniqueReferralCode(trx, name);
    const referrer = await findReferrerByCode(trx, referralCode);

    if (referralCode && !referrer) {
      throw new AppError('Invalid referral code', 400);
    }

    const insertedUsers = await trx('users')
      .insert({
        name,
        email: normalizedEmail,
        phone: normalizedPhone,
        password: hashedPassword,
        role: 'investor',
        status: 'active',
        referral_code: ownReferralCode,
        referred_by_user_id: referrer ? referrer.id : null,
        referred_at: referrer ? trx.fn.now() : null,
      })
      .returning(['id', 'name', 'email', 'phone', 'role', 'status', 'referral_code', 'referred_by_user_id']);

    const user = insertedUsers[0];

    const insertedInvestors = await trx('investors')
      .insert({
        user_id: user.id,
        first_name: firstName,
        middle_name: middleName,
        last_name: lastName,
        dob,
        pan,
        aadhaar,
        risk_profile: riskProfile,
        status: 'active',
      })
      .returning(['id']);

    if (referrer) {
      await createReferralLink({
        trx,
        referrerUserId: referrer.id,
        referredUserId: user.id,
        referralCode,
      });
    }

    return {
      user,
      investorId: insertedInvestors[0].id,
    };
  });

  await createAuditLog({
    userId: result.user.id,
    userRole: 'investor',
    module: 'auth',
    action: 'create',
    status: 'success',
    referenceId: result.user.id,
    referenceType: 'user',
    meta: { stage: 'investor_register' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    ...result.user,
    investorId: result.investorId,
    referralCode: result.user.referral_code,
    referredByUserId: result.user.referred_by_user_id || null,
  };
}

async function registerCorporate({ payload, context }) {
  const {
    name,
    email,
    phone,
    companyName,
    referralCode = null,
    registrationNumber = null,
    companyType = null,
    address = null,
  } = payload;

  if (!name || !email || !phone || !companyName) {
    throw new AppError('name, email, phone and companyName are required', 400);
  }

  const normalizedEmail = normalizeIdentifier(email);
  const normalizedPhone = normalizeIdentifier(phone);

  const existingUser = await db('users')
    .where('email', normalizedEmail)
    .orWhere('phone', normalizedPhone)
    .whereNull('deleted_at')
    .first();

  if (existingUser) {
    throw new AppError('User already exists with this email or phone', 409);
  }

  const randomPassword = generateInternalPassword();
  const hashedPassword = await bcrypt.hash(randomPassword, 10);

  const result = await db.transaction(async (trx) => {
    const ownReferralCode = await buildUniqueReferralCode(trx, name);
    const referrer = await findReferrerByCode(trx, referralCode);

    if (referralCode && !referrer) {
      throw new AppError('Invalid referral code', 400);
    }

    const insertedUsers = await trx('users')
      .insert({
        name,
        email: normalizedEmail,
        phone: normalizedPhone,
        password: hashedPassword,
        role: 'corporate',
        status: 'active',
        referral_code: ownReferralCode,
        referred_by_user_id: referrer ? referrer.id : null,
        referred_at: referrer ? trx.fn.now() : null,
      })
      .returning(['id', 'name', 'email', 'phone', 'role', 'status', 'referral_code', 'referred_by_user_id']);

    const user = insertedUsers[0];

    const insertedCorporates = await trx('corporates')
      .insert({
        user_id: user.id,
        company_name: companyName,
        registration_number: registrationNumber,
        company_type: companyType,
        address,
        status: 'active',
      })
      .returning(['id']);

    if (referrer) {
      await createReferralLink({
        trx,
        referrerUserId: referrer.id,
        referredUserId: user.id,
        referralCode,
      });
    }

    return {
      user,
      corporateId: insertedCorporates[0].id,
    };
  });

  await createAuditLog({
    userId: result.user.id,
    userRole: 'corporate',
    module: 'auth',
    action: 'create',
    status: 'success',
    referenceId: result.user.id,
    referenceType: 'user',
    meta: { stage: 'corporate_register' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    ...result.user,
    corporateId: result.corporateId,
    referralCode: result.user.referral_code,
    referredByUserId: result.user.referred_by_user_id || null,
  };
}

async function requestOtp({ identifier, role, context }) {
  const normalizedRole = String(role || '').trim().toLowerCase();

  if (!OTP_ROLES.includes(normalizedRole)) {
    throw new AppError('OTP login is available only for investor or corporate', 400);
  }

  const user = await findUserByIdentifier(identifier, [normalizedRole]);

  if (!user) {
    await createAuditLog({
      userRole: normalizedRole,
      module: 'auth',
      action: 'login',
      status: 'failed',
      meta: { identifier: normalizeIdentifier(identifier), reason: 'user_not_found', stage: 'otp_request' },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    throw new AppError(`${normalizedRole} user not found`, 404);
  }

  if (user.status && user.status !== 'active') {
    throw new AppError('User account is not active', 403);
  }

  await checkProfileStatus(user);

  const otp = resolveOtpToIssue();
  const hashedOtp = await bcrypt.hash(otp, 10);
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);
  const normalizedIdentifier = normalizeIdentifier(identifier);

  await db.transaction(async (trx) => {
    await trx('auth_otps')
      .where({ user_id: user.id, purpose: 'login' })
      .whereNull('used_at')
      .del();

    await trx('auth_otps').insert({
      user_id: user.id,
      purpose: 'login',
      channel: isEmail(normalizedIdentifier) ? 'email' : 'phone',
      identifier: normalizedIdentifier,
      otp: hashedOtp,
      expires_at: expiresAt,
    });
  });

  await createAuditLog({
    userId: user.id,
    userRole: user.role,
    module: 'auth',
    action: 'login',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    meta: { loginType: 'otp_request' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  const response = {
    message: isEmail(normalizedIdentifier) ? 'OTP sent to your email' : 'OTP sent to your mobile number',
    expiresAt,
  };

  if (isEmail(normalizedIdentifier)) {
    // Without SMTP in development, sendOtpEmail skips delivery and logs the OTP.
    await emailService.sendOtpEmail({
      to: normalizedIdentifier,
      otp,
      purpose: 'login',
      expiresInMinutes: OTP_EXPIRY_MINUTES,
    });
  } else {
    await smsService.sendOtpSms({
      to: normalizedIdentifier,
      otp,
      purpose: 'login',
    });
  }

  // Dev/local: expose OTP in API response (phone + email) so clients can verify without SMS/SMTP.
  if (process.env.NODE_ENV !== 'production' || isAuthDevBypassEnabled()) {
    response.otp = otp;
  }

  if (isAuthDevBypassEnabled()) {
    response.devBypass = true;
    response.devOtpHint = getDevOtp();
  }

  return response;
}

async function verifyOtp({ identifier, role, otp, context }) {
  const normalizedRole = String(role || '').trim().toLowerCase();
  const normalizedIdentifier = normalizeIdentifier(identifier);

  if (!OTP_ROLES.includes(normalizedRole)) {
    throw new AppError('OTP verification is available only for investor or corporate', 400);
  }

  const user = await findUserByIdentifier(normalizedIdentifier, [normalizedRole]);

  if (!user) {
    throw new AppError(`${normalizedRole} user not found`, 404);
  }

  const otpRecord = await db('auth_otps')
    .where({
      user_id: user.id,
      purpose: 'login',
      identifier: normalizedIdentifier,
    })
    .whereNull('used_at')
    .orderBy('id', 'desc')
    .first();

  const isDevOtp = matchesDevOtp(otp);

  if (!otpRecord && !isDevOtp) {
    throw new AppError('OTP not found. Please request a new OTP', 404);
  }

  if (otpRecord && new Date(otpRecord.expires_at) < new Date() && !isDevOtp) {
    throw new AppError('OTP has expired. Please request a new OTP', 400);
  }

  const isOtpValid =
    isDevOtp || (otpRecord ? await bcrypt.compare(String(otp), otpRecord.otp) : false);

  if (!isOtpValid) {
    if (otpRecord) {
      await db('auth_otps')
        .where({ id: otpRecord.id })
        .update({
          attempt_count: otpRecord.attempt_count + 1,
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
      meta: { reason: 'invalid_otp' },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    throw new AppError('Invalid OTP', 401);
  }

  const profile = await checkProfileStatus(user);

  if (otpRecord) {
    await db('auth_otps')
      .where({ id: otpRecord.id })
      .update({
        used_at: db.fn.now(),
        updated_at: db.fn.now(),
      });
  }

  const session = await createSession(user, context, profile);

  await createAuditLog({
    userId: user.id,
    userRole: user.role,
    module: 'auth',
    action: 'login',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    meta: { loginType: 'otp_verify' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return session;
}

async function mpinLogin({ identifier, mpin, fingerprint = false, role, context }) {
  const rawIdentifier = String(identifier || '').trim();
  if (!rawIdentifier) {
    throw new AppError('identifier is required', 400);
  }

  const loginType = fingerprint ? 'fingerprint' : 'mpin';
  let user = null;
  let normalizedIdentifier = rawIdentifier;

  if (role === 'corporate' && isGstin(rawIdentifier)) {
    normalizedIdentifier = normalizeGstin(rawIdentifier);
    user = await findUserByGstin(normalizedIdentifier, role);
  } else {
    const lookup = resolveLoginLookup(rawIdentifier);
    if (!lookup) {
      throw new AppError('identifier is required', 400);
    }
    normalizedIdentifier = lookup.values[0];
    const userQuery = db('users').where({ role }).whereNull('deleted_at');
    if (lookup.values.length === 1) {
      userQuery.where(lookup.column, lookup.values[0]);
    } else {
      userQuery.whereIn(lookup.column, lookup.values);
    }
    user = await userQuery.first();
  }

  if (!user) {
    await createAuditLog({
      userRole: role,
      module: 'auth',
      action: 'login',
      status: 'failed',
      meta: { identifier: normalizedIdentifier, reason: 'user_not_found', loginType },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    throw new AppError('Invalid credentials', 401);
  }

  if (user.status && user.status !== 'active') {
    throw new AppError('User account is not active', 403);
  }

  if (!fingerprint) {
    const normalizedMpin = validateMpin(mpin);
    const isDevMpin = matchesDevMpin(normalizedMpin);

    if (!user.mpin_hash && !isDevMpin) {
      throw new AppError(
        'M-PIN is not set. Activate your account with the email OTP, then set your M-PIN.',
        403,
        { activationRequired: true, nextStep: 'activate' },
        'ACTIVATION_REQUIRED'
      );
    }

    const isMpinValid =
      isDevMpin ||
      (user.mpin_hash ? await bcrypt.compare(normalizedMpin, user.mpin_hash) : false);

    if (!isMpinValid) {
      await createAuditLog({
        userId: user.id,
        userRole: user.role,
        module: 'auth',
        action: 'login',
        status: 'failed',
        referenceId: user.id,
        referenceType: 'user',
        meta: { reason: 'invalid_mpin', loginType },
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
      });

      throw new AppError('Invalid credentials', 401);
    }
  } else if (!user.mpin_hash) {
    // Fingerprint login still requires a completed account (M-PIN was set at signup).
    throw new AppError('M-PIN is not set for this account', 403);
  }

  const profile = await checkProfileStatus(user);

  const deviceVerification = await deviceVerificationService.evaluateLoginDevice({ user, context });
  if (deviceVerification) {
    return deviceVerification;
  }

  const session = await createSession(user, context, profile);

  await createAuditLog({
    userId: user.id,
    userRole: user.role,
    module: 'auth',
    action: 'login',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    meta: { loginType, deviceId: context.deviceId || null },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return session;
}

async function investorMpinLogin({ identifier, email, mpin, fingerprint = false, context }) {
  return mpinLogin({
    identifier: identifier || email,
    mpin,
    fingerprint,
    role: 'investor',
    context,
  });
}

async function corporateMpinLogin({ identifier, mpin, fingerprint = false, context }) {
  return mpinLogin({
    identifier,
    mpin,
    fingerprint,
    role: 'corporate',
    context,
  });
}

const SIGNUP_COMPLETED_STEP = 6;

async function isLoginEligibleUser(user) {
  if (!user || user.status !== 'active') {
    return false;
  }

  if (user.role === 'investor') {
    const investor = await db('investors')
      .where({ user_id: user.id })
      .whereNull('deleted_at')
      .first();

    return Boolean(investor && investor.signup_step >= SIGNUP_COMPLETED_STEP);
  }

  if (user.role === 'corporate') {
    const corporate = await db('corporates')
      .where({ user_id: user.id })
      .whereNull('deleted_at')
      .first();

    return Boolean(corporate && corporate.signup_step >= SIGNUP_COMPLETED_STEP);
  }

  return false;
}

async function checkUserExists({ identifier, email, phone, gstin, role, context = {} }) {
  const loginIdentifier = identifier || gstin || email || phone;
  const normalizedRole = String(role || '').trim().toLowerCase();

  if (!loginIdentifier) {
    throw new AppError('identifier (GSTIN, email or mobile) is required', 400);
  }

  if (!OTP_ROLES.includes(normalizedRole)) {
    throw new AppError('Role must be investor or corporate', 400);
  }

  let user = null;
  let identifierType = isEmail(loginIdentifier) ? 'email' : 'phone';
  if (normalizedRole === 'corporate' && isGstin(loginIdentifier)) {
    identifierType = 'gstin';
    user = await findUserByGstin(loginIdentifier, 'corporate');
  } else {
    user = await findUserByIdentifier(loginIdentifier, [normalizedRole]);
  }

  const exists = user ? await isLoginEligibleUser(user) : false;
  const mpinSet = Boolean(user?.mpin_hash);
  const activationRequired = Boolean(exists && !mpinSet);

  let deviceKnown = null;
  let deviceVerificationRequired = null;
  const deviceId = String(context.deviceId || '').trim();

  if (exists && user && deviceId && deviceVerificationService.isEnabled()) {
    const known = await db('user_trusted_devices')
      .where({ user_id: user.id, device_id: deviceId })
      .whereNull('revoked_at')
      .first('id');
    deviceKnown = Boolean(known);

    if (deviceKnown) {
      deviceVerificationRequired = false;
    } else {
      const everTrusted = await db('user_trusted_devices')
        .where({ user_id: user.id })
        .count('* as count')
        .first();
      // First device is auto-trusted at login; only later devices need OTP.
      deviceVerificationRequired = Number(everTrusted?.count || 0) > 0;
    }
  } else if (exists && deviceVerificationService.isEnabled()) {
    deviceVerificationRequired = false;
  }

  return {
    exists,
    identifierType,
    email: exists ? getUsableEmail(user) : null,
    phone: exists ? getUsablePhone(user) : null,
    phoneIsdCode: exists && getUsablePhone(user) ? user.phone_isd_code || '+91' : null,
    mpinSet: exists ? mpinSet : false,
    activationRequired,
    activationChannels: activationRequired ? getActivationChannels(user) : [],
    mustChangeMpin: Boolean(exists && user?.mpin_change_required),
    nextStep: !exists ? null : activationRequired ? 'activate' : 'login',
    deviceKnown,
    deviceVerificationRequired,
  };
}

/**
 * GSTIN-first entry: fetch company details and decide signup / login / activate.
 */
async function lookupCorporateGst({ gstin, context = {} }) {
  const normalizedGst = normalizeGstin(gstin);
  if (!isGstin(normalizedGst)) {
    throw new AppError('Enter a valid GSTIN', 400);
  }

  let lookup = null;
  try {
    lookup = await surepassService.companyDetails(normalizedGst);
  } catch (error) {
    console.warn(`[auth] GST lookup failed for ${normalizedGst}: ${error.message}`);
  }

  const corporate = await db('corporates')
    .whereNull('deleted_at')
    .whereRaw('UPPER(gstin) = ?', [normalizedGst])
    .first();

  const user = corporate
    ? await db('users')
        .where({ id: corporate.user_id, role: 'corporate' })
        .whereNull('deleted_at')
        .first()
    : null;

  const companyName =
    lookup?.companyName ||
    (corporate && corporate.company_name !== 'Pending' ? corporate.company_name : null);

  const company = lookup
    ? {
        cin: lookup.companyInfo?.cin || lookup.companyId || null,
        address: lookup.companyInfo?.registeredAddress || null,
        companyCategory: lookup.companyInfo?.companyCategory || null,
        companySubCategory: lookup.companyInfo?.companySubCategory || null,
        classOfCompany: lookup.companyInfo?.classOfCompany || null,
        email: lookup.companyInfo?.emailId || null,
      }
    : null;

  const eligible = user ? await isLoginEligibleUser(user) : false;

  if (eligible) {
    const mpinSet = Boolean(user.mpin_hash);
    const devicePreview = await checkUserExists({
      identifier: normalizedGst,
      role: 'corporate',
      context,
    });

    return {
      exists: true,
      gstin: normalizedGst,
      companyName,
      company,
      lookupFound: Boolean(lookup?.companyName),
      mpinSet,
      activationRequired: !mpinSet,
      nextStep: mpinSet ? 'login' : 'activate',
      maskedEmail: maskEmail(user.email),
      maskedPhone: maskPhone(user.phone),
      hasPhone: Boolean(user.phone),
      activationChannels: mpinSet ? [] : getActivationChannels(user),
      deviceKnown: devicePreview.deviceKnown,
      deviceVerificationRequired: devicePreview.deviceVerificationRequired,
    };
  }

  return {
    exists: false,
    gstin: normalizedGst,
    companyName,
    company,
    lookupFound: Boolean(lookup?.companyName),
    mpinSet: false,
    activationRequired: false,
    nextStep: 'signup',
    pendingSignup: Boolean(user && user.status === 'pending'),
  };
}

async function getProfile(userId) {
  const user = await db('users')
    .where({ id: userId })
    .whereNull('deleted_at')
    .first();

  if (!user) {
    throw new AppError('User not found', 404);
  }

  const profile = await checkProfileStatus(user);

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    status: user.status,
    referralCode: user.referral_code || null,
    referredByUserId: user.referred_by_user_id || null,
    ...profile,
  };
}

async function refreshSession({ refreshToken, context }) {
  let decodedRefreshToken;

  try {
    decodedRefreshToken = jwt.verify(
      refreshToken,
      process.env.REFRESH_TOKEN_SECRET || process.env.JWT_SECRET
    );
  } catch (error) {
    throw new AppError('Invalid token', 401);
  }

  if (decodedRefreshToken.type !== 'refresh') {
    throw new AppError('Invalid token', 401);
  }

  const tokenHash = hashToken(refreshToken);

  const storedToken = await db('auth_refresh_tokens')
    .where({ token_hash: tokenHash, user_id: decodedRefreshToken.id })
    .whereNull('revoked_at')
    .first();

  if (!storedToken) {
    throw new AppError('Invalid token', 401);
  }

  if (new Date(storedToken.expires_at) < new Date()) {
    await db('auth_refresh_tokens')
      .where({ id: storedToken.id })
      .update({
        revoked_at: db.fn.now(),
        updated_at: db.fn.now(),
      });

    throw new AppError('Invalid token', 401);
  }

  const user = await db('users')
    .where({ id: decodedRefreshToken.id })
    .whereNull('deleted_at')
    .first();

  if (!user || (user.status && user.status !== 'active')) {
    throw new AppError('User account is not active', 403);
  }

  if (Number(decodedRefreshToken.tokenVersion || 0) !== Number(user.token_version || 0)) {
    throw new AppError('Invalid token', 401);
  }

  const requestDeviceId = String(context.deviceId || '').trim();
  if (storedToken.device_id && requestDeviceId && requestDeviceId !== storedToken.device_id) {
    throw new AppError('Refresh token belongs to a different device', 401);
  }

  const profile = await checkProfileStatus(user);

  await db('auth_refresh_tokens')
    .where({ id: storedToken.id })
    .update({
      revoked_at: db.fn.now(),
      updated_at: db.fn.now(),
    });

  return createSession(
    user,
    {
      ...context,
      deviceId: requestDeviceId || storedToken.device_id || null,
      deviceName: context.deviceName || storedToken.device_name || null,
    },
    profile
  );
}

async function logout({ user, context }) {
  const userId = user.id;

  await db('users')
    .where({ id: userId })
    .update({
      token_version: db.raw('COALESCE(token_version, 0) + 1'),
      updated_at: db.fn.now(),
    });

  if (context.refreshToken) {
    const tokenHash = hashToken(context.refreshToken);

    await db('auth_refresh_tokens')
      .where({ user_id: userId, token_hash: tokenHash })
      .update({
        revoked_at: db.fn.now(),
        updated_at: db.fn.now(),
      });
  } else {
    await db('auth_refresh_tokens')
      .where({ user_id: userId })
      .whereNull('revoked_at')
      .update({
        revoked_at: db.fn.now(),
        updated_at: db.fn.now(),
      });
  }

  await db('auth_refresh_tokens')
    .where('expires_at', '<', db.fn.now())
    .del();

  // Clear pending biometric challenges so an in-flight challenge cannot be reused after logout.
  const hasDevicesTable = await db.schema.hasTable('user_devices');
  if (hasDevicesTable) {
    await db('user_devices')
      .where({ user_id: userId })
      .whereNull('deleted_at')
      .update({
        challenge_nonce: null,
        challenge_expires_at: null,
        updated_at: db.fn.now(),
      });

    if (context.revokeDevices === true) {
      await db('user_devices')
        .where({ user_id: userId, status: 'active' })
        .whereNull('deleted_at')
        .update({
          status: 'revoked',
          biometric_enabled: false,
          deleted_at: db.fn.now(),
          updated_at: db.fn.now(),
        });
    }
  }

  if (context.revokeDevices === true) {
    await deviceVerificationService.revokeTrustedDevices(userId);
  }

  await createAuditLog({
    userId,
    userRole: user.role,
    module: 'auth',
    action: 'logout',
    status: 'success',
    referenceId: userId,
    referenceType: 'user',
    meta: {
      logoutType: 'token',
      revokeDevices: Boolean(context.revokeDevices),
    },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    id: userId,
    role: user.role,
    loggedOut: true,
    revokeDevices: Boolean(context.revokeDevices),
  };
}

async function changePassword({
  userId,
  currentPassword,
  newPassword,
  confirmNewPassword,
  context,
}) {
  if (!currentPassword || !newPassword || !confirmNewPassword) {
    throw new AppError(
      'currentPassword, newPassword and confirmNewPassword are required',
      400
    );
  }

  if (newPassword !== confirmNewPassword) {
    throw new AppError('newPassword and confirmNewPassword must match', 400);
  }

  if (String(newPassword).length < 8) {
    throw new AppError('newPassword must be at least 8 characters', 400);
  }

  if (currentPassword === newPassword) {
    throw new AppError('newPassword must be different from currentPassword', 400);
  }

  const user = await db('users')
    .where({ id: userId })
    .whereNull('deleted_at')
    .first();

  if (!user) {
    throw new AppError('User not found', 404);
  }

  if (!canUsePasswordLogin(user.role)) {
    throw new AppError('Password change is not available for this account type', 403);
  }

  if (!user.password) {
    throw new AppError('Password is not set for this account', 400);
  }

  const isCurrentValid = await bcrypt.compare(currentPassword, user.password);

  if (!isCurrentValid) {
    await createAuditLog({
      userId: user.id,
      userRole: user.role,
      module: 'auth',
      action: 'update',
      status: 'failed',
      referenceId: user.id,
      referenceType: 'user',
      meta: { stage: 'change_password', reason: 'invalid_current_password' },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    throw new AppError('Current password is incorrect', 401);
  }

  const hashedPassword = await bcrypt.hash(String(newPassword), 10);

  await db.transaction(async (trx) => {
    await trx('users')
      .where({ id: user.id })
      .update({
        password: hashedPassword,
        token_version: db.raw('COALESCE(token_version, 0) + 1'),
        updated_at: db.fn.now(),
      });

    await trx('auth_refresh_tokens')
      .where({ user_id: user.id })
      .whereNull('revoked_at')
      .update({
        revoked_at: db.fn.now(),
        updated_at: db.fn.now(),
      });
  });

  await createAuditLog({
    userId: user.id,
    userRole: user.role,
    module: 'auth',
    action: 'update',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    meta: { stage: 'change_password' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    id: user.id,
    role: user.role,
    requireRelogin: true,
  };
}

const FORGOT_MPIN_PURPOSE = 'forgot_mpin';
const FORGOT_MPIN_RESET_TOKEN_TYPE = 'forgot_mpin_reset';
const FORGOT_MPIN_RESET_TOKEN_EXPIRES_IN =
  process.env.FORGOT_MPIN_RESET_TOKEN_EXPIRES_IN || '15m';

function buildForgotMpinResetToken(user) {
  return jwt.sign(
    {
      id: user.id,
      role: user.role,
      email: user.email,
      type: FORGOT_MPIN_RESET_TOKEN_TYPE,
    },
    process.env.ACCESS_TOKEN_SECRET || process.env.JWT_SECRET,
    {
      expiresIn: FORGOT_MPIN_RESET_TOKEN_EXPIRES_IN,
    }
  );
}

function verifyForgotMpinResetToken(resetToken, expectedRole) {
  let decoded;

  try {
    decoded = jwt.verify(
      resetToken,
      process.env.ACCESS_TOKEN_SECRET || process.env.JWT_SECRET
    );
  } catch (error) {
    throw new AppError('Invalid or expired reset token. Please verify OTP again', 401);
  }

  if (
    !decoded ||
    decoded.type !== FORGOT_MPIN_RESET_TOKEN_TYPE ||
    !decoded.id ||
    String(decoded.role || '').toLowerCase() !== String(expectedRole || '').toLowerCase()
  ) {
    throw new AppError('Invalid reset token', 401);
  }

  return decoded;
}

const ACTIVATE_ACCOUNT_PURPOSE = 'activate_account';

async function resolveActivationUser({ email, gstin, role }) {
  if (gstin || (email && isGstin(email))) {
    const value = normalizeGstin(gstin || email);
    const user = await findUserByGstin(value, role);
    return { user, gstin: value };
  }
  const normalizedEmail = normalizeIdentifier(email);
  if (!normalizedEmail || !isEmail(normalizedEmail)) {
    throw new AppError('Valid GSTIN or email is required', 400);
  }
  const user = await findUserByIdentifier(normalizedEmail, [role]);
  return { user, email: normalizedEmail };
}

function resolveActivationChannel(channel, user) {
  const available = getActivationChannels(user);
  const requested = String(channel || '').trim().toLowerCase();
  const normalized = ['phone', 'sms', 'mobile'].includes(requested) ? 'mobile' : requested;

  if (!normalized) {
    if (!available.length) {
      throw new AppError('No email or mobile number on this account to send the activation OTP', 400);
    }
    return available[0];
  }

  if (!['email', 'mobile'].includes(normalized)) {
    throw new AppError('channel must be email or mobile', 400);
  }

  if (!available.includes(normalized)) {
    throw new AppError(
      normalized === 'mobile'
        ? 'No Indian mobile number on this account to send the activation OTP'
        : 'No usable email on this account to send the activation OTP',
      400,
      { activationChannels: available }
    );
  }

  return normalized;
}

async function requestAccountActivationOtp({
  email,
  gstin,
  channel,
  role = 'corporate',
  context = {},
}) {
  const normalizedRole = String(role || '').trim().toLowerCase();

  if (!OTP_ROLES.includes(normalizedRole)) {
    throw new AppError('Account activation is available only for investor or corporate', 400);
  }

  const resolved = await resolveActivationUser({ email, gstin, role: normalizedRole });
  const user = resolved.user;
  if (!user || !(await isLoginEligibleUser(user))) {
    throw new AppError(`${normalizedRole} user not found`, 404);
  }
  if (user.status && user.status !== 'active') {
    throw new AppError('User account is not active', 403);
  }
  if (user.mpin_hash) {
    throw new AppError('M-PIN is already set. Please log in with your M-PIN.', 400, null, 'MPIN_ALREADY_SET');
  }

  const resolvedChannel = resolveActivationChannel(channel, user);
  const destination = resolvedChannel === 'mobile' ? getUsablePhone(user) : getUsableEmail(user);

  const otp = resolveOtpToIssue();
  const hashedOtp = await bcrypt.hash(otp, 10);
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

  await db.transaction(async (trx) => {
    await trx('auth_otps')
      .where({ user_id: user.id, purpose: ACTIVATE_ACCOUNT_PURPOSE })
      .whereNull('used_at')
      .del();

    await trx('auth_otps').insert({
      user_id: user.id,
      purpose: ACTIVATE_ACCOUNT_PURPOSE,
      channel: resolvedChannel === 'mobile' ? 'phone' : 'email',
      identifier: destination,
      otp: hashedOtp,
      expires_at: expiresAt,
    });
  });

  await createAuditLog({
    userId: user.id,
    userRole: user.role,
    module: 'auth',
    action: 'update',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    meta: {
      stage: 'activate_account_otp_request',
      gstin: resolved.gstin || null,
      channel: resolvedChannel,
    },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  if (resolvedChannel === 'mobile') {
    await smsService.sendOtpSms({ to: destination, otp, purpose: ACTIVATE_ACCOUNT_PURPOSE });
  } else {
    await emailService.sendOtpEmail({
      to: destination,
      otp,
      purpose: ACTIVATE_ACCOUNT_PURPOSE,
      expiresInMinutes: OTP_EXPIRY_MINUTES,
    });
  }

  const response = {
    activationRequired: true,
    nextStep: 'verify_otp_and_set_mpin',
    gstin: resolved.gstin || null,
    channel: resolvedChannel,
    activationChannels: getActivationChannels(user),
    email: resolvedChannel === 'email' ? destination : null,
    maskedEmail: resolvedChannel === 'email' ? maskEmail(destination) : null,
    phone: resolvedChannel === 'mobile' ? destination : null,
    maskedPhone: resolvedChannel === 'mobile' ? maskPhone(destination) : null,
    expiresAt,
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
 * Bulk-imported / no-MPIN accounts: verify email or mobile OTP, set M-PIN, trust device, auto-login.
 */
async function activateAccountWithOtp({
  email,
  gstin,
  otp,
  mpin,
  confirmMpin,
  role = 'corporate',
  context = {},
}) {
  const normalizedRole = String(role || '').trim().toLowerCase();

  if (!OTP_ROLES.includes(normalizedRole)) {
    throw new AppError('Account activation is available only for investor or corporate', 400);
  }
  if (!otp) {
    throw new AppError('otp is required', 400);
  }

  const resolved = await resolveActivationUser({ email, gstin, role: normalizedRole });
  const user = resolved.user;
  if (!user || !(await isLoginEligibleUser(user))) {
    throw new AppError(`${normalizedRole} user not found`, 404);
  }
  if (user.status && user.status !== 'active') {
    throw new AppError('User account is not active', 403);
  }
  if (user.mpin_hash) {
    throw new AppError('M-PIN is already set. Please log in with your M-PIN.', 400, null, 'MPIN_ALREADY_SET');
  }

  // Latest activation OTP, whichever channel (email or mobile) it was sent on.
  const otpRecord = await db('auth_otps')
    .where({
      user_id: user.id,
      purpose: ACTIVATE_ACCOUNT_PURPOSE,
    })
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
    if (Number(otpRecord.attempt_count || 0) >= 5) {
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
    throw new AppError('Invalid OTP', 401);
  }

  const normalizedMpin = validateMpinPair(mpin, confirmMpin);
  const mpinHash = await bcrypt.hash(normalizedMpin, 10);

  await db.transaction(async (trx) => {
    if (otpRecord) {
      await trx('auth_otps')
        .where({ id: otpRecord.id })
        .update({ used_at: trx.fn.now(), updated_at: trx.fn.now() });
    }

    await trx('users')
      .where({ id: user.id })
      .update({
        mpin_hash: mpinHash,
        mpin_set_at: trx.fn.now(),
        mpin_change_required: false,
        updated_at: trx.fn.now(),
      });
  });

  const refreshed = await db('users').where({ id: user.id }).first();

  // Trust this device and issue session — no second email/MPIN login step.
  if (deviceVerificationService.isEnabled()) {
    await deviceVerificationService.trustCurrentDevice({ userId: refreshed.id, context });
  }

  const session = await issueUserSession(refreshed, context);

  await createAuditLog({
    userId: user.id,
    userRole: user.role,
    module: 'auth',
    action: 'login',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    meta: { stage: 'activate_account_set_mpin', deviceId: context.deviceId || null },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    ...session,
    activated: true,
    mustChangeMpin: false,
    user: {
      ...session.user,
      mustChangeMpin: false,
    },
  };
}

async function requestForgotMpinOtp({ email, role = 'corporate', context }) {
  const normalizedRole = String(role || '').trim().toLowerCase();
  const normalizedEmail = normalizeIdentifier(email);

  if (!OTP_ROLES.includes(normalizedRole)) {
    throw new AppError('Forgot M-PIN is available only for investor or corporate', 400);
  }

  if (!normalizedEmail || !isEmail(normalizedEmail)) {
    throw new AppError('Valid email is required', 400);
  }

  const user = await findUserByIdentifier(normalizedEmail, [normalizedRole]);

  if (!user) {
    await createAuditLog({
      userRole: normalizedRole,
      module: 'auth',
      action: 'update',
      status: 'failed',
      meta: {
        identifier: normalizedEmail,
        reason: 'user_not_found',
        stage: 'forgot_mpin_otp_request',
      },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    throw new AppError(`${normalizedRole} user not found`, 404);
  }

  if (user.status && user.status !== 'active') {
    throw new AppError('User account is not active', 403);
  }

  await checkProfileStatus(user);

  const otp = resolveOtpToIssue();
  const hashedOtp = await bcrypt.hash(otp, 10);
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

  await db.transaction(async (trx) => {
    await trx('auth_otps')
      .where({ user_id: user.id, purpose: FORGOT_MPIN_PURPOSE })
      .whereNull('used_at')
      .del();

    await trx('auth_otps').insert({
      user_id: user.id,
      purpose: FORGOT_MPIN_PURPOSE,
      channel: 'email',
      identifier: normalizedEmail,
      otp: hashedOtp,
      expires_at: expiresAt,
    });
  });

  await createAuditLog({
    userId: user.id,
    userRole: user.role,
    module: 'auth',
    action: 'update',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    meta: { stage: 'forgot_mpin_otp_request' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  await emailService.sendOtpEmail({
    to: normalizedEmail,
    otp,
    purpose: FORGOT_MPIN_PURPOSE,
    expiresInMinutes: OTP_EXPIRY_MINUTES,
  });

  const response = {
    message: 'OTP sent to your email',
    email: normalizedEmail,
    expiresAt,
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

async function verifyForgotMpinOtp({ email, otp, role = 'corporate', context }) {
  const normalizedRole = String(role || '').trim().toLowerCase();
  const normalizedEmail = normalizeIdentifier(email);

  if (!OTP_ROLES.includes(normalizedRole)) {
    throw new AppError('Forgot M-PIN is available only for investor or corporate', 400);
  }

  if (!normalizedEmail || !isEmail(normalizedEmail)) {
    throw new AppError('Valid email is required', 400);
  }

  if (!otp) {
    throw new AppError('otp is required', 400);
  }

  const user = await findUserByIdentifier(normalizedEmail, [normalizedRole]);

  if (!user) {
    throw new AppError(`${normalizedRole} user not found`, 404);
  }

  if (user.status && user.status !== 'active') {
    throw new AppError('User account is not active', 403);
  }

  await checkProfileStatus(user);

  const otpRecord = await db('auth_otps')
    .where({
      user_id: user.id,
      purpose: FORGOT_MPIN_PURPOSE,
      identifier: normalizedEmail,
    })
    .whereNull('used_at')
    .orderBy('id', 'desc')
    .first();

  const isDevOtp = matchesDevOtp(otp);

  if (!otpRecord && !isDevOtp) {
    throw new AppError('OTP not found. Please request a new OTP', 404);
  }

  if (otpRecord && new Date(otpRecord.expires_at) < new Date() && !isDevOtp) {
    throw new AppError('OTP has expired. Please request a new OTP', 400);
  }

  const isOtpValid =
    isDevOtp || (otpRecord ? await bcrypt.compare(String(otp), otpRecord.otp) : false);

  if (!isOtpValid) {
    if (otpRecord) {
      await db('auth_otps')
        .where({ id: otpRecord.id })
        .update({
          attempt_count: otpRecord.attempt_count + 1,
          updated_at: db.fn.now(),
        });
    }

    await createAuditLog({
      userId: user.id,
      userRole: user.role,
      module: 'auth',
      action: 'update',
      status: 'failed',
      referenceId: user.id,
      referenceType: 'user',
      meta: { reason: 'invalid_otp', stage: 'forgot_mpin_verify_otp' },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    throw new AppError('Invalid OTP', 401);
  }

  if (otpRecord) {
    await db('auth_otps')
      .where({ id: otpRecord.id })
      .update({
        used_at: db.fn.now(),
        updated_at: db.fn.now(),
      });
  }

  const resetToken = buildForgotMpinResetToken(user);

  await createAuditLog({
    userId: user.id,
    userRole: user.role,
    module: 'auth',
    action: 'update',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    meta: { stage: 'forgot_mpin_verify_otp' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    email: normalizedEmail,
    resetToken,
    nextStep: 'reset_mpin',
  };
}

async function resetMpinWithOtp({
  resetToken,
  mpin,
  confirmMpin,
  role = 'corporate',
  context,
}) {
  const normalizedRole = String(role || '').trim().toLowerCase();

  if (!OTP_ROLES.includes(normalizedRole)) {
    throw new AppError('Forgot M-PIN is available only for investor or corporate', 400);
  }

  if (!resetToken) {
    throw new AppError('resetToken is required. Verify OTP first', 400);
  }

  const decoded = verifyForgotMpinResetToken(resetToken, normalizedRole);
  const user = await db('users').where({ id: decoded.id }).first();

  if (!user || String(user.role || '').toLowerCase() !== normalizedRole) {
    throw new AppError(`${normalizedRole} user not found`, 404);
  }

  if (user.status && user.status !== 'active') {
    throw new AppError('User account is not active', 403);
  }

  await checkProfileStatus(user);

  const normalizedMpin = validateMpinPair(mpin, confirmMpin);
  const mpinHash = await bcrypt.hash(normalizedMpin, 10);

  await db.transaction(async (trx) => {
    await trx('users')
      .where({ id: user.id })
      .update({
        mpin_hash: mpinHash,
        mpin_set_at: trx.fn.now(),
        token_version: trx.raw('COALESCE(token_version, 0) + 1'),
        updated_at: trx.fn.now(),
      });

    await trx('auth_refresh_tokens')
      .where({ user_id: user.id })
      .whereNull('revoked_at')
      .update({
        revoked_at: trx.fn.now(),
        updated_at: trx.fn.now(),
      });
  });

  await createAuditLog({
    userId: user.id,
    userRole: user.role,
    module: 'auth',
    action: 'update',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    meta: { stage: 'forgot_mpin_reset' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    email: user.email,
    requireRelogin: true,
  };
}

async function issueUserSession(user, context) {
  const profile = await checkProfileStatus(user);
  return createSession(user, context, profile);
}

module.exports = {
  activateAccountWithOtp,
  adminLogin,
  changeMpin,
  changePassword,
  checkUserExists,
  corporateMpinLogin,
  getProfile,
  investorMpinLogin,
  issueUserSession,
  lookupCorporateGst,
  logout,
  refreshSession,
  registerCorporate,
  registerInvestor,
  requestAccountActivationOtp,
  requestForgotMpinOtp,
  requestOtp,
  resetMpinWithOtp,
  verifyForgotMpinOtp,
  verifyOtp,
};
