const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');
const { createAuditLog } = require('../../../shared/utils/auditLogger');
const { buildUniqueReferralCode } = require('../../../shared/services/referral.service');
const emailService = require('../../../shared/services/email.service');
const smsService = require('../../../shared/services/sms.service');
const surepassService = require('../../../shared/services/surepass.service');
const authService = require('../../auth/auth.service');
const { validateMpinPair } = require('../../../shared/utils/mpin');
const { validatePan } = require('../../../shared/utils/pan');
const {
  isAuthDevBypassEnabled,
  matchesDevOtp,
  resolveOtpToIssue,
  getDevOtp,
} = require('../../../shared/utils/authDevBypass');
const { SIGNUP_STEP, OTP_PURPOSE } = require('../constants/signupSteps');

const OTP_EXPIRY_MINUTES = Number(process.env.OTP_EXPIRES_MINUTES || 10);
const SIGNUP_TOKEN_EXPIRES_IN = process.env.SIGNUP_TOKEN_EXPIRES_IN || '30m';

function normalizeIsd(isdCode) {
  const raw = String(isdCode || '').trim();

  if (!raw) {
    throw new AppError('isdCode is required', 400);
  }

  const digits = raw.replace(/\D/g, '');
  return `+${digits}`;
}

function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');

  if (!digits || digits.length < 6) {
    throw new AppError('Valid phone number is required', 400);
  }

  return digits;
}

function normalizeEmail(email) {
  const normalized = String(email || '').trim().toLowerCase();

  if (!normalized.includes('@')) {
    throw new AppError('Valid email is required', 400);
  }

  return normalized;
}

function isIndiaIsd(isdCode) {
  return normalizeIsd(isdCode) === '+91';
}

function isPendingSignupEmail(email) {
  return /@signup\.macforr\.local$/i.test(String(email || ''));
}

function buildPendingEmail(userId) {
  return `pending_${userId}@signup.macforr.local`;
}

function buildSignupToken(userId) {
  return jwt.sign(
    { id: userId, type: 'signup' },
    process.env.SIGNUP_TOKEN_SECRET || process.env.ACCESS_TOKEN_SECRET || process.env.JWT_SECRET,
    { expiresIn: SIGNUP_TOKEN_EXPIRES_IN }
  );
}

function buildNextStepResponse({ signupStep, skipMobileOtp, userId, signupToken, extra = {} }) {
  let nextStep = 'phone';

  if (signupStep >= SIGNUP_STEP.COMPLETED) {
    nextStep = 'completed';
  } else if (signupStep === SIGNUP_STEP.MPIN_SET) {
    nextStep = 'pan';
  } else if (signupStep === SIGNUP_STEP.EMAIL_VERIFIED) {
    nextStep = 'mpin';
  } else if (signupStep === SIGNUP_STEP.EMAIL) {
    nextStep = 'verify_email_otp';
  } else if (signupStep === SIGNUP_STEP.PHONE_DONE) {
    nextStep = 'email';
  } else if (signupStep === SIGNUP_STEP.PHONE && !skipMobileOtp) {
    nextStep = 'verify_phone_otp';
  } else if (signupStep === SIGNUP_STEP.PHONE && skipMobileOtp) {
    nextStep = 'email';
  }

  return {
    signupToken,
    userId,
    signupStep,
    skipMobileOtp: Boolean(skipMobileOtp),
    nextStep,
    ...extra,
  };
}

async function loadSignupUser(userId) {
  const user = await db('users')
    .where({ id: userId, role: 'investor' })
    .whereNull('deleted_at')
    .first();

  if (!user) {
    throw new AppError('Signup session not found', 404);
  }

  const investor = await db('investors')
    .where({ user_id: user.id })
    .whereNull('deleted_at')
    .first();

  if (!investor) {
    throw new AppError('Investor profile not found', 404);
  }

  if (user.status === 'active' && investor.signup_step >= SIGNUP_STEP.COMPLETED) {
    throw new AppError('Signup already completed. Please login.', 409);
  }

  return { user, investor };
}

async function issueOtp({ userId, identifier, channel, purpose }) {
  const otp = resolveOtpToIssue();
  const hashedOtp = await bcrypt.hash(otp, 10);
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);
  const normalizedIdentifier = String(identifier).trim().toLowerCase();

  await db.transaction(async (trx) => {
    await trx('auth_otps')
      .where({ user_id: userId, purpose })
      .whereNull('used_at')
      .del();

    await trx('auth_otps').insert({
      user_id: userId,
      purpose,
      channel,
      identifier: normalizedIdentifier,
      otp: hashedOtp,
      expires_at: expiresAt,
    });
  });

  const response = {
    message: 'OTP sent successfully',
    expiresAt,
  };

  if (channel === 'email') {
    // Without SMTP in development, sendOtpEmail skips delivery and logs the OTP.
    await emailService.sendOtpEmail({
      to: normalizedIdentifier,
      otp,
      purpose,
      expiresInMinutes: OTP_EXPIRY_MINUTES,
    });
  } else if (channel === 'phone' || channel === 'sms') {
    await smsService.sendOtpSms({
      to: normalizedIdentifier,
      otp,
      purpose,
    });
  }

  // Dev/local: expose OTP in API response (same as phone OTP) so Postman can verify without SMS/SMTP.
  if (process.env.NODE_ENV !== 'production' || isAuthDevBypassEnabled()) {
    response.otp = otp;
  }

  if (isAuthDevBypassEnabled()) {
    response.devBypass = true;
    response.devOtpHint = getDevOtp();
  }

  return response;
}

async function verifyStoredOtp({ userId, identifier, otp, purpose }) {
  const normalizedIdentifier = String(identifier).trim().toLowerCase();
  const isDevOtp = matchesDevOtp(otp);

  const otpRecord = await db('auth_otps')
    .where({
      user_id: userId,
      purpose,
      identifier: normalizedIdentifier,
    })
    .whereNull('used_at')
    .orderBy('id', 'desc')
    .first();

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
}

function splitFullName(fullName) {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);

  if (parts.length === 0) {
    return { firstName: 'Pending', middleName: null, lastName: null };
  }

  if (parts.length === 1) {
    return { firstName: parts[0], middleName: null, lastName: null };
  }

  return {
    firstName: parts[0],
    middleName: parts.length > 2 ? parts.slice(1, -1).join(' ') : null,
    lastName: parts[parts.length - 1],
  };
}

async function submitPhone({ phone, isdCode, context }) {
  const normalizedPhone = normalizePhone(phone);
  const normalizedIsd = normalizeIsd(isdCode);
  const skipMobileOtp = !isIndiaIsd(normalizedIsd);

  const existingUser = await db('users')
    .where({ phone: normalizedPhone, role: 'investor' })
    .whereNull('deleted_at')
    .first();

  if (existingUser && existingUser.status === 'active') {
    const investor = await db('investors').where({ user_id: existingUser.id }).whereNull('deleted_at').first();

    if (investor && investor.signup_step >= SIGNUP_STEP.COMPLETED) {
      throw new AppError('Account already exists. Please login.', 409);
    }
  }

  let user;
  let investor;

  if (existingUser && existingUser.status === 'pending') {
    user = existingUser;
    investor = await db('investors').where({ user_id: user.id }).whereNull('deleted_at').first();

    if (!investor) {
      throw new AppError('Investor profile not found', 404);
    }
  } else if (existingUser) {
    throw new AppError('Account already exists. Please login.', 409);
  } else {
    const randomPassword = `sys_${Math.random().toString(36).slice(2)}_${Date.now()}`;
    const hashedPassword = await bcrypt.hash(randomPassword, 10);

    const result = await db.transaction(async (trx) => {
      const insertedUsers = await trx('users')
        .insert({
          name: 'Pending',
          email: `pending_${Date.now()}@signup.macforr.local`,
          phone: normalizedPhone,
          password: hashedPassword,
          role: 'investor',
          status: 'pending',
          phone_isd_code: normalizedIsd,
          skip_mobile_otp: skipMobileOtp,
        })
        .returning(['id', 'email', 'phone', 'phone_isd_code', 'skip_mobile_otp', 'status']);

      const insertedUser = insertedUsers[0];
      const pendingEmail = buildPendingEmail(insertedUser.id);

      await trx('users')
        .where({ id: insertedUser.id })
        .update({ email: pendingEmail, updated_at: trx.fn.now() });

      insertedUser.email = pendingEmail;

      const insertedInvestors = await trx('investors')
        .insert({
          user_id: insertedUser.id,
          status: 'pending',
          signup_step: SIGNUP_STEP.PHONE,
        })
        .returning(['id', 'signup_step']);

      return {
        user: insertedUser,
        investor: insertedInvestors[0],
      };
    });

    user = result.user;
    investor = result.investor;
  }

  await db('users')
    .where({ id: user.id })
    .update({
      phone: normalizedPhone,
      phone_isd_code: normalizedIsd,
      skip_mobile_otp: skipMobileOtp,
      updated_at: db.fn.now(),
    });

  await db('investors')
    .where({ id: investor.id })
    .update({
      signup_step: SIGNUP_STEP.PHONE,
      updated_at: db.fn.now(),
    });

  let otpPayload = null;

  if (!skipMobileOtp) {
    otpPayload = await issueOtp({
      userId: user.id,
      identifier: normalizedPhone,
      channel: 'phone',
      purpose: OTP_PURPOSE.SIGNUP_PHONE,
    });
  } else {
    await db('investors')
      .where({ id: investor.id })
      .update({
        signup_step: SIGNUP_STEP.PHONE_DONE,
        is_phone_verified: true,
        updated_at: db.fn.now(),
      });
  }

  const signupToken = buildSignupToken(user.id);

  await createAuditLog({
    userId: user.id,
    userRole: 'investor',
    module: 'auth',
    action: 'create',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    meta: {
      stage: 'investor_signup_phone',
      skipMobileOtp,
      isdCode: normalizedIsd,
    },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return buildNextStepResponse({
    signupStep: skipMobileOtp ? SIGNUP_STEP.PHONE_DONE : SIGNUP_STEP.PHONE,
    skipMobileOtp,
    userId: user.id,
    signupToken,
    extra: {
      phone: normalizedPhone,
      isdCode: normalizedIsd,
      otp: otpPayload,
    },
  });
}

async function verifyPhoneOtp({ userId, otp, context }) {
  const { user, investor } = await loadSignupUser(userId);

  if (user.skip_mobile_otp) {
    throw new AppError('Phone OTP verification is not required for this number', 400);
  }

  if (investor.signup_step < SIGNUP_STEP.PHONE) {
    throw new AppError('Please submit phone number first', 400);
  }

  await verifyStoredOtp({
    userId: user.id,
    identifier: user.phone,
    otp,
    purpose: OTP_PURPOSE.SIGNUP_PHONE,
  });

  await db('investors')
    .where({ id: investor.id })
    .update({
      is_phone_verified: true,
      signup_step: SIGNUP_STEP.PHONE_DONE,
      updated_at: db.fn.now(),
    });

  await createAuditLog({
    userId: user.id,
    userRole: 'investor',
    module: 'auth',
    action: 'update',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    meta: { stage: 'investor_signup_phone_verified' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return buildNextStepResponse({
    signupStep: SIGNUP_STEP.PHONE_DONE,
    skipMobileOtp: false,
    userId: user.id,
    signupToken: buildSignupToken(user.id),
    extra: {
      phone: user.phone,
      isdCode: user.phone_isd_code,
      isPhoneVerified: true,
    },
  });
}

async function resendOtp({ userId, channel, context }) {
  const { user, investor } = await loadSignupUser(userId);

  const requestedChannel = String(channel || '')
    .trim()
    .toLowerCase();

  let resolvedChannel = requestedChannel;
  if (!resolvedChannel) {
    if (investor.signup_step === SIGNUP_STEP.PHONE && !user.skip_mobile_otp) {
      resolvedChannel = 'phone';
    } else if (investor.signup_step === SIGNUP_STEP.EMAIL) {
      resolvedChannel = 'email';
    } else {
      throw new AppError('No pending OTP to resend for the current signup step', 400);
    }
  }

  if (resolvedChannel === 'sms') {
    resolvedChannel = 'phone';
  }

  if (!['phone', 'email'].includes(resolvedChannel)) {
    throw new AppError('channel must be phone or email', 400);
  }

  let otpPayload;
  let extra = {};

  if (resolvedChannel === 'phone') {
    if (user.skip_mobile_otp) {
      throw new AppError('Phone OTP is not required for this number', 400);
    }

    if (investor.signup_step !== SIGNUP_STEP.PHONE) {
      throw new AppError('Phone OTP can only be resent while phone verification is pending', 400);
    }

    if (!user.phone) {
      throw new AppError('Please submit phone number first', 400);
    }

    otpPayload = await issueOtp({
      userId: user.id,
      identifier: user.phone,
      channel: 'phone',
      purpose: OTP_PURPOSE.SIGNUP_PHONE,
    });

    extra = {
      channel: 'phone',
      phone: user.phone,
      isdCode: user.phone_isd_code,
      otp: otpPayload,
    };
  } else {
    if (investor.signup_step !== SIGNUP_STEP.EMAIL) {
      throw new AppError('Email OTP can only be resent while email verification is pending', 400);
    }

    if (!user.email || isPendingSignupEmail(user.email)) {
      throw new AppError('Please submit email first', 400);
    }

    otpPayload = await issueOtp({
      userId: user.id,
      identifier: user.email,
      channel: 'email',
      purpose: OTP_PURPOSE.SIGNUP_EMAIL,
    });

    extra = {
      channel: 'email',
      email: user.email,
      otp: otpPayload,
    };
  }

  await createAuditLog({
    userId: user.id,
    userRole: 'investor',
    module: 'auth',
    action: 'update',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    meta: { stage: 'investor_signup_resend_otp', channel: resolvedChannel },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return buildNextStepResponse({
    signupStep: investor.signup_step,
    skipMobileOtp: user.skip_mobile_otp,
    userId: user.id,
    signupToken: buildSignupToken(user.id),
    extra,
  });
}

async function submitEmail({ userId, email, context }) {
  const { user, investor } = await loadSignupUser(userId);
  const normalizedEmail = normalizeEmail(email);

  if (investor.signup_step < SIGNUP_STEP.PHONE_DONE) {
    throw new AppError('Please complete phone verification first', 400);
  }

  const duplicateEmail = await db('users')
    .where({ email: normalizedEmail })
    .whereNot({ id: user.id })
    .whereNull('deleted_at')
    .first();

  if (duplicateEmail && !isPendingSignupEmail(duplicateEmail.email)) {
    throw new AppError('Email is already registered', 409);
  }

  await db('users')
    .where({ id: user.id })
    .update({
      email: normalizedEmail,
      updated_at: db.fn.now(),
    });

  await db('investors')
    .where({ id: investor.id })
    .update({
      signup_step: SIGNUP_STEP.EMAIL,
      updated_at: db.fn.now(),
    });

  const otpPayload = await issueOtp({
    userId: user.id,
    identifier: normalizedEmail,
    channel: 'email',
    purpose: OTP_PURPOSE.SIGNUP_EMAIL,
  });

  await createAuditLog({
    userId: user.id,
    userRole: 'investor',
    module: 'auth',
    action: 'update',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    meta: { stage: 'investor_signup_email' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return buildNextStepResponse({
    signupStep: SIGNUP_STEP.EMAIL,
    skipMobileOtp: user.skip_mobile_otp,
    userId: user.id,
    signupToken: buildSignupToken(user.id),
    extra: {
      email: normalizedEmail,
      otp: otpPayload,
    },
  });
}

async function verifyEmailOtp({ userId, otp, context }) {
  const { user, investor } = await loadSignupUser(userId);

  if (investor.signup_step < SIGNUP_STEP.EMAIL) {
    throw new AppError('Please submit email first', 400);
  }

  if (isPendingSignupEmail(user.email)) {
    throw new AppError('Please submit a valid email first', 400);
  }

  await verifyStoredOtp({
    userId: user.id,
    identifier: user.email,
    otp,
    purpose: OTP_PURPOSE.SIGNUP_EMAIL,
  });

  await db('investors')
    .where({ id: investor.id })
    .update({
      is_email_verified: true,
      signup_step: SIGNUP_STEP.EMAIL_VERIFIED,
      updated_at: db.fn.now(),
    });

  await createAuditLog({
    userId: user.id,
    userRole: 'investor',
    module: 'auth',
    action: 'update',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    meta: { stage: 'investor_signup_email_verified' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return buildNextStepResponse({
    signupStep: SIGNUP_STEP.EMAIL_VERIFIED,
    skipMobileOtp: user.skip_mobile_otp,
    userId: user.id,
    signupToken: buildSignupToken(user.id),
    extra: {
      email: user.email,
      isEmailVerified: true,
    },
  });
}

async function setMpin({ userId, mpin, confirmMpin, name, fullName, context }) {
  const { user, investor } = await loadSignupUser(userId);

  if (investor.signup_step < SIGNUP_STEP.EMAIL_VERIFIED) {
    throw new AppError('Please verify email before setting M-PIN', 400);
  }

  if (user.mpin_hash || investor.signup_step >= SIGNUP_STEP.MPIN_SET) {
    throw new AppError('M-PIN is already set', 409);
  }

  const normalizedMpin = validateMpinPair(mpin, confirmMpin);
  const mpinHash = await bcrypt.hash(normalizedMpin, 10);
  const displayName = name || fullName;
  const trimmedName = displayName ? String(displayName).trim() : user.name || 'Pending';
  const { firstName, middleName, lastName } = splitFullName(trimmedName);

  await db.transaction(async (trx) => {
    await trx('users')
      .where({ id: user.id })
      .update({
        name: trimmedName,
        mpin_hash: mpinHash,
        mpin_set_at: trx.fn.now(),
        updated_at: trx.fn.now(),
      });

    await trx('investors')
      .where({ id: investor.id })
      .update({
        first_name: firstName,
        middle_name: middleName,
        last_name: lastName,
        signup_step: SIGNUP_STEP.MPIN_SET,
        updated_at: trx.fn.now(),
      });
  });

  await createAuditLog({
    userId: user.id,
    userRole: 'investor',
    module: 'auth',
    action: 'create',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    meta: { stage: 'investor_signup_mpin' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return buildNextStepResponse({
    signupStep: SIGNUP_STEP.MPIN_SET,
    skipMobileOtp: user.skip_mobile_otp,
    userId: user.id,
    signupToken: buildSignupToken(user.id),
    extra: {
      isMpinSet: true,
    },
  });
}

async function submitPan({ userId, fullName, pan, dob, context }) {
  const { user, investor } = await loadSignupUser(userId);

  if (investor.signup_step < SIGNUP_STEP.MPIN_SET) {
    throw new AppError('Please set M-PIN before submitting PAN', 400);
  }

  if (investor.signup_step >= SIGNUP_STEP.COMPLETED) {
    throw new AppError('Signup already completed. Please login.', 409);
  }

  if (!user.mpin_hash) {
    throw new AppError('M-PIN is required to complete signup', 400);
  }

  if (!pan) {
    throw new AppError('pan is required', 400);
  }

  const normalizedPan = validatePan(pan);
  let verifiedDob = null;

  if (dob) {
    const parsedDob = new Date(dob);
    if (Number.isNaN(parsedDob.getTime())) {
      throw new AppError('Invalid date of birth', 400);
    }
    verifiedDob = parsedDob.toISOString().slice(0, 10);
  }

  const panVerification = await surepassService.panComprehensiveVerify({
    pan: normalizedPan,
    fullName: fullName ? String(fullName).trim() : null,
    dob: verifiedDob,
  });

  const { panType, panCategory } = panVerification;
  const cin = panVerification.cin || null;
  const verifiedFullName = panVerification.fullName || fullName || user.name || 'Pending';
  verifiedDob = panVerification.dob || verifiedDob;

  const trimmedName = verifiedFullName || user.name || 'Pending';
  const { firstName, middleName, lastName } = splitFullName(trimmedName);

  const referralCode = await db.transaction(async (trx) => {
    const ownReferralCode =
      user.referral_code || (await buildUniqueReferralCode(trx, trimmedName));

    await trx('users')
      .where({ id: user.id })
      .update({
        name: trimmedName,
        status: 'active',
        referral_code: ownReferralCode,
        updated_at: trx.fn.now(),
      });

    await trx('investors')
      .where({ id: investor.id })
      .update({
        first_name: firstName,
        middle_name: middleName,
        last_name: lastName,
        pan: normalizedPan,
        pan_type: panType,
        cin,
        dob: verifiedDob,
        status: 'active',
        signup_step: SIGNUP_STEP.COMPLETED,
        updated_at: trx.fn.now(),
      });

    return ownReferralCode;
  });

  const updatedUser = await db('users').where({ id: user.id }).first();
  const session = await authService.issueUserSession(updatedUser, context);

  await createAuditLog({
    userId: user.id,
    userRole: 'investor',
    module: 'auth',
    action: 'create',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    meta: {
      stage: 'investor_signup_completed',
      panType,
      panCategory,
      cin,
      source: panVerification?.source || null,
    },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
    user: session.user,
    signupStep: SIGNUP_STEP.COMPLETED,
    skipMobileOtp: updatedUser.skip_mobile_otp,
    userId: updatedUser.id,
    nextStep: 'completed',
    referralCode,
    isMpinSet: true,
    pan: normalizedPan,
    panType,
    panCategory,
    nextFlow: panType,
    cin,
    companyName: panType === 'company' ? panVerification?.companyName || null : null,
    panVerified: true,
    panDetails: panVerification,
  };
}

async function getSignupStatus({ userId }) {
  const user = await db('users')
    .where({ id: userId, role: 'investor' })
    .whereNull('deleted_at')
    .first();

  if (!user) {
    throw new AppError('Signup session not found', 404);
  }

  const investor = await db('investors')
    .where({ user_id: user.id })
    .whereNull('deleted_at')
    .first();

  if (!investor) {
    throw new AppError('Investor profile not found', 404);
  }

  return buildNextStepResponse({
    signupStep: investor.signup_step,
    skipMobileOtp: user.skip_mobile_otp,
    userId: user.id,
    signupToken: buildSignupToken(user.id),
    extra: {
      phone: user.phone,
      isdCode: user.phone_isd_code,
      email: isPendingSignupEmail(user.email) ? null : user.email,
      isPhoneVerified: investor.is_phone_verified,
      isEmailVerified: investor.is_email_verified,
      isMpinSet: Boolean(user.mpin_hash),
      pan: investor.pan || null,
      panType: investor.pan_type || null,
      cin: investor.cin || null,
      nextFlow: investor.pan_type || null,
    },
  });
}

module.exports = {
  submitPhone,
  verifyPhoneOtp,
  resendOtp,
  submitEmail,
  verifyEmailOtp,
  setMpin,
  submitPan,
  getSignupStatus,
};
