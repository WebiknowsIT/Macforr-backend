const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');
const { createAuditLog } = require('../../../shared/utils/auditLogger');
const { buildUniqueReferralCode } = require('../../../shared/services/referral.service');
const emailService = require('../../../shared/services/email.service');
const authService = require('../../auth/auth.service');
const { validateMpinPair } = require('../../../shared/utils/mpin');
const {
  isAuthDevBypassEnabled,
  matchesDevOtp,
  resolveOtpToIssue,
  getDevOtp,
} = require('../../../shared/utils/authDevBypass');
const { SIGNUP_STEP, OTP_PURPOSE } = require('../constants/signupSteps');
const onboardingService = require('./onboarding.service');
const surepassService = require('../../../shared/services/surepass.service');

const REGISTRATION_PATHS = { CIN: 'cin', GST: 'gst', MANUAL: 'manual' };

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

/**
 * Signup is the first 50% of the account journey.
 * Steps: phone, email, mpin, company (+ branding and information when there is no CIN/GST).
 */
function buildSignupProgress({ signupStep, registrationPath = null, brandingDone = false, informationDone = false }) {
  const completed = signupStep >= SIGNUP_STEP.COMPLETED;
  const steps = [
    { key: 'phone', label: 'Mobile', done: completed || signupStep >= SIGNUP_STEP.PHONE_DONE },
    { key: 'email', label: 'Email', done: completed || signupStep >= SIGNUP_STEP.EMAIL_VERIFIED },
    { key: 'mpin', label: 'Set MPIN', done: completed || signupStep >= SIGNUP_STEP.MPIN_SET },
    { key: 'company', label: 'CIN or GST', done: completed || Boolean(registrationPath) },
  ];
  if (registrationPath === REGISTRATION_PATHS.MANUAL) {
    steps.push(
      { key: 'company_branding', label: 'Company Branding', done: completed || brandingDone },
      { key: 'company_information', label: 'Company Information', done: completed || informationDone }
    );
  }

  const doneCount = steps.filter((step) => step.done).length;
  const currentIndex = steps.findIndex((step) => !step.done);
  return {
    percent: completed ? 50 : Math.round((doneCount / steps.length) * 50),
    totalSteps: steps.length,
    completedSteps: doneCount,
    steps: steps.map((step, index) => ({
      key: step.key,
      label: step.label,
      status: step.done ? 'completed' : index === currentIndex ? 'in_progress' : 'pending',
    })),
  };
}

function buildNextStepResponse({
  signupStep,
  skipMobileOtp,
  userId,
  signupToken,
  companyState = null,
  extra = {},
}) {
  let nextStep = 'phone';

  if (signupStep >= SIGNUP_STEP.COMPLETED) {
    nextStep = 'completed';
  } else if (signupStep === SIGNUP_STEP.MPIN_SET) {
    nextStep = companyState?.nextStep || 'company';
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
    registrationPath: companyState?.registrationPath || null,
    progress: buildSignupProgress({
      signupStep,
      registrationPath: companyState?.registrationPath || null,
      brandingDone: companyState?.brandingDone,
      informationDone: companyState?.informationDone,
    }),
    ...extra,
  };
}

async function loadCompanyState(userId) {
  const { corporate, kycRequest } = await onboardingService.loadCorporateContext(userId);
  const meta = onboardingService.parseMeta(kycRequest.meta);
  const registrationPath = meta.registrationPath || null;
  let brandingDone = false;
  let informationDone = false;

  if (registrationPath === REGISTRATION_PATHS.MANUAL) {
    const profile = await onboardingService.getProfileSubSteps(corporate, {});
    brandingDone = profile.brandingDone;
    informationDone = profile.informationDone;
  }

  let nextStep = 'company';
  if (registrationPath === REGISTRATION_PATHS.MANUAL) {
    nextStep = !brandingDone ? 'company_branding' : !informationDone ? 'company_information' : 'complete';
  }

  return { corporate, kycRequest, meta, registrationPath, brandingDone, informationDone, nextStep };
}

/** After a phone re-verification, continue from the furthest step already finished. */
function resumeStepAfterPhone(user, corporate) {
  const emailVerified = corporate.is_email_verified && !isPendingSignupEmail(user.email);
  if (emailVerified && user.mpin_hash) return SIGNUP_STEP.MPIN_SET;
  if (emailVerified) return SIGNUP_STEP.EMAIL_VERIFIED;
  return SIGNUP_STEP.PHONE_DONE;
}

async function loadSignupUser(userId) {
  const user = await db('users')
    .where({ id: userId, role: 'corporate' })
    .whereNull('deleted_at')
    .first();

  if (!user) {
    throw new AppError('Signup session not found', 404);
  }

  const corporate = await db('corporates')
    .where({ user_id: user.id })
    .whereNull('deleted_at')
    .first();

  if (!corporate) {
    throw new AppError('Corporate profile not found', 404);
  }

  if (user.status === 'active' && corporate.signup_step >= SIGNUP_STEP.COMPLETED) {
    throw new AppError('Signup already completed. Please login.', 409);
  }

  return { user, corporate };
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

async function submitPhone({ phone, isdCode, context }) {
  const normalizedPhone = normalizePhone(phone);
  const normalizedIsd = normalizeIsd(isdCode);
  const skipMobileOtp = !isIndiaIsd(normalizedIsd);

  const existingUser = await db('users')
    .where({ phone: normalizedPhone, role: 'corporate' })
    .whereNull('deleted_at')
    .first();

  if (existingUser && existingUser.status === 'active') {
    const corporate = await db('corporates')
      .where({ user_id: existingUser.id })
      .whereNull('deleted_at')
      .first();

    if (corporate && corporate.signup_step >= SIGNUP_STEP.COMPLETED) {
      throw new AppError('Account already exists. Please login.', 409);
    }
  }

  let user;
  let corporate;

  if (existingUser && existingUser.status === 'pending') {
    user = existingUser;
    corporate = await db('corporates')
      .where({ user_id: user.id })
      .whereNull('deleted_at')
      .first();

    if (!corporate) {
      throw new AppError('Corporate profile not found', 404);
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
          role: 'corporate',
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

      const insertedCorporates = await trx('corporates')
        .insert({
          user_id: insertedUser.id,
          company_name: 'Pending',
          status: 'pending',
          signup_step: SIGNUP_STEP.PHONE,
        })
        .returning(['id', 'signup_step']);

      return {
        user: insertedUser,
        corporate: insertedCorporates[0],
      };
    });

    user = result.user;
    corporate = result.corporate;
  }

  await db('users')
    .where({ id: user.id })
    .update({
      phone: normalizedPhone,
      phone_isd_code: normalizedIsd,
      skip_mobile_otp: skipMobileOtp,
      updated_at: db.fn.now(),
    });

  await db('corporates')
    .where({ id: corporate.id })
    .update({
      signup_step: SIGNUP_STEP.PHONE,
      updated_at: db.fn.now(),
    });

  let otpPayload = null;
  let signupStepAfterPhone = SIGNUP_STEP.PHONE;

  if (!skipMobileOtp) {
    otpPayload = await issueOtp({
      userId: user.id,
      identifier: normalizedPhone,
      channel: 'phone',
      purpose: OTP_PURPOSE.SIGNUP_PHONE,
    });
  } else {
    const freshUser = await db('users').where({ id: user.id }).first();
    const freshCorporate = await db('corporates').where({ id: corporate.id }).first();
    signupStepAfterPhone = resumeStepAfterPhone(freshUser, freshCorporate);
    await db('corporates')
      .where({ id: corporate.id })
      .update({
        signup_step: signupStepAfterPhone,
        is_phone_verified: true,
        updated_at: db.fn.now(),
      });
  }

  const signupToken = buildSignupToken(user.id);

  await createAuditLog({
    userId: user.id,
    userRole: 'corporate',
    module: 'auth',
    action: 'create',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    meta: {
      stage: 'corporate_signup_phone',
      skipMobileOtp,
      isdCode: normalizedIsd,
    },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return buildNextStepResponse({
    signupStep: signupStepAfterPhone,
    skipMobileOtp,
    userId: user.id,
    signupToken,
    companyState:
      signupStepAfterPhone === SIGNUP_STEP.MPIN_SET ? await loadCompanyState(user.id) : null,
    extra: {
      phone: normalizedPhone,
      isdCode: normalizedIsd,
      otp: otpPayload,
    },
  });
}

async function verifyPhoneOtp({ userId, otp, context }) {
  const { user, corporate } = await loadSignupUser(userId);

  if (user.skip_mobile_otp) {
    throw new AppError('Phone OTP verification is not required for this number', 400);
  }

  if (corporate.signup_step < SIGNUP_STEP.PHONE) {
    throw new AppError('Please submit phone number first', 400);
  }

  await verifyStoredOtp({
    userId: user.id,
    identifier: user.phone,
    otp,
    purpose: OTP_PURPOSE.SIGNUP_PHONE,
  });

  const nextSignupStep = resumeStepAfterPhone(user, corporate);
  await db('corporates')
    .where({ id: corporate.id })
    .update({
      is_phone_verified: true,
      signup_step: nextSignupStep,
      updated_at: db.fn.now(),
    });

  await createAuditLog({
    userId: user.id,
    userRole: 'corporate',
    module: 'auth',
    action: 'update',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    meta: { stage: 'corporate_signup_phone_verified' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return buildNextStepResponse({
    signupStep: nextSignupStep,
    skipMobileOtp: false,
    userId: user.id,
    signupToken: buildSignupToken(user.id),
    companyState: nextSignupStep === SIGNUP_STEP.MPIN_SET ? await loadCompanyState(user.id) : null,
    extra: {
      phone: user.phone,
      isdCode: user.phone_isd_code,
      isPhoneVerified: true,
    },
  });
}

async function resendOtp({ userId, channel, context }) {
  const { user, corporate } = await loadSignupUser(userId);

  const requestedChannel = String(channel || '')
    .trim()
    .toLowerCase();

  let resolvedChannel = requestedChannel;
  if (!resolvedChannel) {
    if (corporate.signup_step === SIGNUP_STEP.PHONE && !user.skip_mobile_otp) {
      resolvedChannel = 'phone';
    } else if (corporate.signup_step === SIGNUP_STEP.EMAIL) {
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

    if (corporate.signup_step !== SIGNUP_STEP.PHONE) {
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
    if (corporate.signup_step !== SIGNUP_STEP.EMAIL) {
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
    userRole: 'corporate',
    module: 'auth',
    action: 'update',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    meta: { stage: 'corporate_signup_resend_otp', channel: resolvedChannel },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return buildNextStepResponse({
    signupStep: corporate.signup_step,
    skipMobileOtp: user.skip_mobile_otp,
    userId: user.id,
    signupToken: buildSignupToken(user.id),
    extra,
  });
}

async function submitEmail({ userId, email, context }) {
  const { user, corporate } = await loadSignupUser(userId);
  const normalizedEmail = normalizeEmail(email);

  if (corporate.signup_step < SIGNUP_STEP.PHONE_DONE) {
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

  await db('corporates')
    .where({ id: corporate.id })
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
    userRole: 'corporate',
    module: 'auth',
    action: 'update',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    meta: { stage: 'corporate_signup_email' },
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
  const { user, corporate } = await loadSignupUser(userId);

  if (corporate.signup_step < SIGNUP_STEP.EMAIL) {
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

  await db('corporates')
    .where({ id: corporate.id })
    .update({
      is_email_verified: true,
      signup_step: SIGNUP_STEP.EMAIL_VERIFIED,
      updated_at: db.fn.now(),
    });

  await createAuditLog({
    userId: user.id,
    userRole: 'corporate',
    module: 'auth',
    action: 'update',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    meta: { stage: 'corporate_signup_email_verified' },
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

async function setMpin({ userId, mpin, confirmMpin, context }) {
  const { user, corporate } = await loadSignupUser(userId);

  if (corporate.signup_step < SIGNUP_STEP.EMAIL_VERIFIED) {
    throw new AppError('Please verify email before setting M-PIN', 400);
  }

  const normalizedMpin = validateMpinPair(mpin, confirmMpin);
  const mpinHash = await bcrypt.hash(normalizedMpin, 10);

  await db('users')
    .where({ id: user.id })
    .update({
      mpin_hash: mpinHash,
      mpin_set_at: db.fn.now(),
      updated_at: db.fn.now(),
    });

  await db('corporates')
    .where({ id: corporate.id })
    .update({
      signup_step: SIGNUP_STEP.MPIN_SET,
      updated_at: db.fn.now(),
    });

  await createAuditLog({
    userId: user.id,
    userRole: 'corporate',
    module: 'auth',
    action: 'update',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    meta: { stage: 'corporate_signup_mpin_set' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return buildNextStepResponse({
    signupStep: SIGNUP_STEP.MPIN_SET,
    skipMobileOtp: user.skip_mobile_otp,
    userId: user.id,
    signupToken: buildSignupToken(user.id),
    companyState: await loadCompanyState(user.id),
    extra: { isMpinSet: true },
  });
}

/** Last signup step: activates the account and returns login tokens. */
async function finalizeSignup({ userId, context, stage }) {
  const user = await db('users').where({ id: userId }).first();
  const corporate = await db('corporates').where({ user_id: userId }).whereNull('deleted_at').first();
  const companyName =
    corporate.company_name && corporate.company_name !== 'Pending' ? corporate.company_name : null;

  const referralCode = await db.transaction(async (trx) => {
    const ownReferralCode =
      user.referral_code || (await buildUniqueReferralCode(trx, companyName || user.name || 'Pending'));

    await trx('users')
      .where({ id: user.id })
      .update({
        status: 'active',
        referral_code: ownReferralCode,
        name: user.name && user.name !== 'Pending' ? user.name : companyName || user.name,
        updated_at: trx.fn.now(),
      });

    await trx('corporates')
      .where({ id: corporate.id })
      .update({
        status: 'active',
        signup_step: SIGNUP_STEP.COMPLETED,
        step_completed: 1,
        updated_at: trx.fn.now(),
      });

    return ownReferralCode;
  });

  const updatedUser = await db('users').where({ id: user.id }).first();
  const session = await authService.issueUserSession(updatedUser, context);
  const { registrationPath } = await loadCompanyState(user.id);

  await createAuditLog({
    userId: user.id,
    userRole: 'corporate',
    module: 'auth',
    action: 'create',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    meta: { stage: stage || 'corporate_signup_complete', registrationPath },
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
    registrationPath,
    companyName,
    referralCode,
    isMpinSet: true,
    progress: buildSignupProgress({ signupStep: SIGNUP_STEP.COMPLETED, registrationPath }),
  };
}

async function assertCompanyStepOpen(userId) {
  const { user, corporate } = await loadSignupUser(userId);
  if (corporate.signup_step < SIGNUP_STEP.MPIN_SET || !user.mpin_hash) {
    throw new AppError('Please set M-PIN first', 400);
  }
  return { user, corporate };
}

/**
 * Company identification after M-PIN.
 * payload: { idNumber } (CIN or GST), optional companyName for GST, or { noRegistration: true }.
 */
async function submitCompany({ userId, payload = {}, context }) {
  const { user } = await assertCompanyStepOpen(userId);
  const { corporate, kycRequest } = await onboardingService.loadCorporateContext(userId);

  const noRegistration = ['true', '1', 'yes', true, 1].includes(
    typeof payload.noRegistration === 'string' ? payload.noRegistration.trim().toLowerCase() : payload.noRegistration
  );

  if (noRegistration) {
    await onboardingService.updateKycMeta(kycRequest.id, {
      registrationPath: REGISTRATION_PATHS.MANUAL,
      companyDetailsVerified: true,
      companyDetailsSkipped: true,
      companyDetailsVerifiedAt: new Date().toISOString(),
    });

    return buildNextStepResponse({
      signupStep: SIGNUP_STEP.MPIN_SET,
      skipMobileOtp: user.skip_mobile_otp,
      userId: user.id,
      signupToken: buildSignupToken(user.id),
      companyState: await loadCompanyState(user.id),
    });
  }

  const idNumber = payload.idNumber || payload.cin || payload.gst || payload.gstin;
  const registration = onboardingService.classifyRegistrationNumber(idNumber);
  if (!registration) {
    throw new AppError('Enter a valid CIN or GST number, or choose that you have neither', 400);
  }

  const typedName = String(payload.companyName || '').trim();

  if (registration.kind === 'cin') {
    const details = await surepassService.companyDetails(registration.value);
    if (!details.companyName && typedName) {
      details.companyName = typedName;
    }
    if (!details.companyName) {
      return buildNextStepResponse({
        signupStep: SIGNUP_STEP.MPIN_SET,
        skipMobileOtp: user.skip_mobile_otp,
        userId: user.id,
        signupToken: buildSignupToken(user.id),
        extra: { nextStep: 'company_name', companyNameRequired: true, cin: registration.value },
      });
    }

    await onboardingService.persistCinCompanyDetails({
      corporate,
      kycRequestId: kycRequest.id,
      cin: registration.value,
      details,
      extraMeta: { registrationPath: REGISTRATION_PATHS.CIN },
    });

    return finalizeSignup({ userId: user.id, context, stage: 'corporate_signup_cin' });
  }

  // The same company-details lookup accepts a GSTIN in id_number.
  let lookup = null;
  try {
    lookup = await surepassService.companyDetails(registration.value);
  } catch (error) {
    console.warn(`[signup] company lookup failed for GST ${registration.value}: ${error.message}`);
  }

  const companyName = lookup?.companyName || typedName;
  if (!companyName) {
    return buildNextStepResponse({
      signupStep: SIGNUP_STEP.MPIN_SET,
      skipMobileOtp: user.skip_mobile_otp,
      userId: user.id,
      signupToken: buildSignupToken(user.id),
      extra: { nextStep: 'company_name', companyNameRequired: true, gst: registration.value },
    });
  }

  const linkedCin = onboardingService.classifyRegistrationNumber(lookup?.companyInfo?.cin || lookup?.companyId);
  if (lookup && linkedCin?.kind === 'cin') {
    await onboardingService.persistCinCompanyDetails({
      corporate,
      kycRequestId: kycRequest.id,
      cin: linkedCin.value,
      details: { ...lookup, companyName },
    });
  }

  await onboardingService.persistGstCompany({
    corporate,
    kycRequestId: kycRequest.id,
    gst: registration.value,
    companyName,
    gstDetails: lookup
      ? { companyName: lookup.companyName || null, address: lookup.companyInfo?.registeredAddress || null, source: lookup.source }
      : null,
    extraMeta: {
      registrationPath: REGISTRATION_PATHS.GST,
      companyNameSource: lookup?.companyName ? 'lookup' : 'user',
    },
  });

  return finalizeSignup({ userId: user.id, context, stage: 'corporate_signup_gst' });
}

async function assertManualPath(userId) {
  const state = await loadCompanyState(userId);
  if (state.registrationPath !== REGISTRATION_PATHS.MANUAL) {
    throw new AppError('Company branding at signup is only for companies without CIN or GST', 400);
  }
  return state;
}

/** No CIN/GST path, step 1: company name, logo, cover, tagline. */
async function saveSignupBranding({ userId, payload, files, req, context }) {
  const { user } = await assertCompanyStepOpen(userId);
  await assertManualPath(userId);

  const data = await onboardingService.saveCompanyProfileBranding({
    userId,
    payload,
    files,
    req,
    context,
    duringSignup: true,
  });

  const state = await loadCompanyState(userId);
  if (!state.brandingDone) {
    throw new AppError('companyName is required', 400);
  }

  return buildNextStepResponse({
    signupStep: SIGNUP_STEP.MPIN_SET,
    skipMobileOtp: user.skip_mobile_otp,
    userId: user.id,
    signupToken: buildSignupToken(user.id),
    companyState: state,
    extra: { branding: data.companyProfile?.branding || null },
  });
}

/** No CIN/GST path, step 2: business type, category, turnover, description, established. Completes signup. */
async function saveSignupInformation({ userId, payload, req, context }) {
  const { user } = await assertCompanyStepOpen(userId);
  const before = await assertManualPath(userId);
  if (!before.brandingDone) {
    throw new AppError('Please complete Company Branding first', 400);
  }

  const data = await onboardingService.saveCompanyProfileInformation({
    userId,
    payload,
    req,
    context,
    duringSignup: true,
  });

  const state = await loadCompanyState(userId);
  if (!state.informationDone) {
    return buildNextStepResponse({
      signupStep: SIGNUP_STEP.MPIN_SET,
      skipMobileOtp: user.skip_mobile_otp,
      userId: user.id,
      signupToken: buildSignupToken(user.id),
      companyState: state,
      extra: {
        message: 'Company information saved. Fill all required fields to continue.',
        information: data.companyProfile?.information || null,
      },
    });
  }

  await onboardingService.updateKycMeta(state.kycRequest.id, {
    signupProfileSteps: ['branding', 'information'],
  });

  return finalizeSignup({ userId: user.id, context, stage: 'corporate_signup_manual' });
}

async function getSignupStatus({ userId }) {
  const user = await db('users')
    .where({ id: userId, role: 'corporate' })
    .whereNull('deleted_at')
    .first();

  if (!user) {
    throw new AppError('Signup session not found', 404);
  }

  const corporate = await db('corporates')
    .where({ user_id: user.id })
    .whereNull('deleted_at')
    .first();

  if (!corporate) {
    throw new AppError('Corporate profile not found', 404);
  }

  return buildNextStepResponse({
    signupStep: corporate.signup_step,
    skipMobileOtp: user.skip_mobile_otp,
    userId: user.id,
    signupToken: buildSignupToken(user.id),
    companyState: corporate.signup_step === SIGNUP_STEP.MPIN_SET ? await loadCompanyState(user.id) : null,
    extra: {
      phone: user.phone,
      isdCode: user.phone_isd_code,
      email: isPendingSignupEmail(user.email) ? null : user.email,
      isPhoneVerified: corporate.is_phone_verified,
      isEmailVerified: corporate.is_email_verified,
      isMpinSet: Boolean(user.mpin_hash),
      companyName: corporate.company_name === 'Pending' ? null : corporate.company_name,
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
  submitCompany,
  saveSignupBranding,
  saveSignupInformation,
  getSignupStatus,
};
