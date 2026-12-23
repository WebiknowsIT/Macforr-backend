const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');
const { createAuditLog } = require('../../../shared/utils/auditLogger');
const { buildUniqueReferralCode } = require('../../../shared/services/referral.service');
const emailService = require('../../../shared/services/email.service');
const smsService = require('../../../shared/services/sms.service');
const authService = require('../../auth/auth.service');
const surepassService = require('../../../shared/services/surepass.service');
const onboardingService = require('./onboarding.service');
const { validateMpinPair } = require('../../../shared/utils/mpin');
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

/**
 * Another user already holding this email/phone. Unfinished corporate signups that never
 * verified the value don't count, so an abandoned signup can't lock someone else out.
 */
async function findConflictingUser({ column, value, userId, verifiedFlag, role = null }) {
  const query = db('users')
    .leftJoin('corporates', function joinCorporates() {
      this.on('corporates.user_id', '=', 'users.id').andOnNull('corporates.deleted_at');
    })
    .where(`users.${column}`, value)
    .whereNot('users.id', userId)
    .whereNull('users.deleted_at')
    .where(function excludeUnverifiedSignups() {
      this.whereNot('users.status', 'pending')
        .orWhereNull('corporates.id')
        .orWhere(`corporates.${verifiedFlag}`, true);
    })
    .select('users.id');

  if (role) {
    query.where('users.role', role);
  }

  return query.first();
}

/** Email/phone the user is currently verifying, taken from the latest unused OTP. */
async function getPendingOtpIdentifier(userId, purpose) {
  const row = await db('auth_otps')
    .where({ user_id: userId, purpose })
    .whereNull('used_at')
    .orderBy('id', 'desc')
    .first();

  return row ? row.identifier : null;
}

const OTP_RESEND_COOLDOWN_SECONDS = Number(process.env.OTP_RESEND_COOLDOWN_SECONDS || 30);

/** Blocks rapid resends (SMS costs money); skipped in dev-bypass mode. */
async function assertResendCooldown(userId, purpose) {
  if (isAuthDevBypassEnabled() || OTP_RESEND_COOLDOWN_SECONDS <= 0) {
    return;
  }

  const latest = await db('auth_otps')
    .where({ user_id: userId, purpose })
    .whereNull('used_at')
    .orderBy('id', 'desc')
    .first();

  if (!latest) {
    return;
  }

  const elapsed = (Date.now() - new Date(latest.created_at).getTime()) / 1000;
  const wait = Math.ceil(OTP_RESEND_COOLDOWN_SECONDS - elapsed);

  if (wait > 0) {
    throw new AppError(`Please wait ${wait} seconds before requesting a new OTP`, 429, {
      retryAfterSeconds: wait,
    });
  }
}

function buildSignupToken(userId) {
  return jwt.sign(
    { id: userId, type: 'signup' },
    process.env.SIGNUP_TOKEN_SECRET || process.env.ACCESS_TOKEN_SECRET || process.env.JWT_SECRET,
    { expiresIn: SIGNUP_TOKEN_EXPIRES_IN }
  );
}

function buildNextStepResponse({
  signupStep,
  skipMobileOtp,
  userId,
  signupToken,
  isPhoneVerified = false,
  isEmailVerified = false,
  extra = {},
}) {
  // Order: GST → Email → Mobile → M-PIN
  let nextStep = 'gst';

  if (signupStep >= SIGNUP_STEP.COMPLETED) {
    nextStep = 'completed';
  } else if (isEmailVerified && (isPhoneVerified || skipMobileOtp)) {
    nextStep = 'mpin';
  } else if (
    isEmailVerified &&
    signupStep === SIGNUP_STEP.PHONE &&
    !skipMobileOtp &&
    !isPhoneVerified
  ) {
    nextStep = 'verify_phone_otp';
  } else if (isEmailVerified || signupStep >= SIGNUP_STEP.EMAIL_VERIFIED) {
    nextStep = 'phone';
  } else if (signupStep === SIGNUP_STEP.EMAIL) {
    nextStep = 'verify_email_otp';
  } else if (signupStep >= SIGNUP_STEP.GST_DONE) {
    nextStep = 'email';
  }

  return {
    signupToken,
    corporateSignupToken: signupToken,
    userId,
    signupStep,
    skipMobileOtp: Boolean(skipMobileOtp),
    nextStep,
    ...extra,
  };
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

async function issueOtp({ userId, identifier, channel, purpose, deliverTo = identifier }) {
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
      to: String(deliverTo).trim().toLowerCase(),
      otp,
      purpose,
      expiresInMinutes: OTP_EXPIRY_MINUTES,
    });
  } else if (channel === 'phone' || channel === 'sms') {
    // Without Fast2SMS in development, sendOtpSms skips delivery and logs the OTP.
    await smsService.sendOtpSms({
      to: String(deliverTo).trim(),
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

async function submitGst({ gstin, context }) {
  const registration = onboardingService.classifyRegistrationNumber(gstin);
  if (!registration || registration.kind !== 'gst') {
    throw new AppError('Enter a valid GSTIN', 400);
  }
  const normalizedGst = registration.value;

  const existingCorporate = await db('corporates')
    .whereNull('deleted_at')
    .whereRaw('UPPER(gstin) = ?', [normalizedGst])
    .first();

  if (existingCorporate) {
    const existingUser = await db('users')
      .where({ id: existingCorporate.user_id, role: 'corporate' })
      .whereNull('deleted_at')
      .first();

    if (
      existingUser &&
      existingUser.status === 'active' &&
      existingCorporate.signup_step >= SIGNUP_STEP.COMPLETED
    ) {
      throw new AppError(
        existingUser.mpin_hash
          ? 'This GSTIN is already registered. Please login with your M-PIN.'
          : 'This GSTIN is already registered. Activate your account with email OTP and set an M-PIN.',
        409,
        {
          exists: true,
          nextStep: existingUser.mpin_hash ? 'login' : 'activate',
          activationRequired: !existingUser.mpin_hash,
          gstin: normalizedGst,
        },
        existingUser.mpin_hash ? 'GST_LOGIN' : 'GST_ACTIVATE'
      );
    }

    if (existingUser && existingUser.status === 'pending') {
      return buildNextStepResponse({
        signupStep: existingCorporate.signup_step,
        skipMobileOtp: existingUser.skip_mobile_otp,
        userId: existingUser.id,
        signupToken: buildSignupToken(existingUser.id),
        isPhoneVerified: Boolean(existingCorporate.is_phone_verified),
        isEmailVerified: Boolean(existingCorporate.is_email_verified),
        extra: {
          gstin: normalizedGst,
          companyName:
            existingCorporate.company_name === 'Pending' ? null : existingCorporate.company_name,
          resumed: true,
        },
      });
    }
  }

  let lookup = null;
  try {
    lookup = await surepassService.companyDetails(normalizedGst);
  } catch (error) {
    console.warn(`[signup] GST lookup failed for ${normalizedGst}: ${error.message}`);
  }

  const companyName = lookup?.companyName ? String(lookup.companyName).trim() : null;
  const randomPassword = `sys_${Math.random().toString(36).slice(2)}_${Date.now()}`;
  const hashedPassword = await bcrypt.hash(randomPassword, 10);

  const created = await db.transaction(async (trx) => {
    const [insertedUser] = await trx('users')
      .insert({
        name: companyName || 'Pending',
        email: `pending_${Date.now()}@signup.macforr.local`,
        phone: null,
        password: hashedPassword,
        role: 'corporate',
        status: 'pending',
      })
      .returning(['id', 'email', 'phone', 'status']);

    const pendingEmail = buildPendingEmail(insertedUser.id);
    await trx('users')
      .where({ id: insertedUser.id })
      .update({ email: pendingEmail, updated_at: trx.fn.now() });
    insertedUser.email = pendingEmail;

    const [insertedCorporate] = await trx('corporates')
      .insert({
        user_id: insertedUser.id,
        company_name: companyName || 'Pending',
        gstin: normalizedGst,
        status: 'pending',
        signup_step: SIGNUP_STEP.GST_DONE,
        is_email_verified: false,
        is_phone_verified: false,
      })
      .returning(['id', 'signup_step', 'company_name', 'gstin']);

    await trx('kyc_requests').insert({
      user_id: insertedUser.id,
      user_type: 'corporate',
      kyc_type: 'full',
      status: 'draft',
      meta: JSON.stringify({
        registrationPath: 'gst',
        companyDetailsVerified: Boolean(companyName),
        companyDetailsLookupFound: Boolean(companyName),
        gst: normalizedGst,
      }),
    });

    return { user: insertedUser, corporate: insertedCorporate };
  });

  const { corporate: freshCorporate, kycRequest } = await onboardingService.loadCorporateContext(
    created.user.id
  );
  await onboardingService.persistGstCompany({
    corporate: freshCorporate,
    kycRequestId: kycRequest.id,
    gst: normalizedGst,
    companyName,
    gstDetails: lookup
      ? {
          companyName,
          address: lookup.companyInfo?.registeredAddress || null,
          source: lookup.source,
        }
      : null,
    extraMeta: {
      registrationPath: 'gst',
      companyDetailsLookupFound: Boolean(companyName),
      companyNameSource: companyName ? 'lookup' : 'pending',
    },
  });

  const linkedCin = onboardingService.classifyRegistrationNumber(
    lookup?.companyInfo?.cin || lookup?.companyId
  );
  if (companyName && linkedCin?.kind === 'cin') {
    await onboardingService.persistCinCompanyDetails({
      corporate: await db('corporates').where({ id: freshCorporate.id }).first(),
      kycRequestId: kycRequest.id,
      cin: linkedCin.value,
      details: { ...lookup, companyName },
      extraMeta: { registrationPath: 'gst', companyDetailsLookupFound: true },
    });
  }

  await createAuditLog({
    userId: created.user.id,
    userRole: 'corporate',
    module: 'auth',
    action: 'create',
    status: 'success',
    referenceId: created.user.id,
    referenceType: 'user',
    meta: {
      stage: 'corporate_signup_gst',
      gstin: normalizedGst,
      lookupFound: Boolean(companyName),
    },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return buildNextStepResponse({
    signupStep: SIGNUP_STEP.GST_DONE,
    skipMobileOtp: false,
    userId: created.user.id,
    signupToken: buildSignupToken(created.user.id),
    isPhoneVerified: false,
    isEmailVerified: false,
    extra: {
      gstin: normalizedGst,
      companyName,
      lookupFound: Boolean(companyName),
      company: lookup
        ? {
            cin: lookup.companyInfo?.cin || lookup.companyId || null,
            address: lookup.companyInfo?.registeredAddress || null,
            companyCategory: lookup.companyInfo?.companyCategory || null,
            companySubCategory: lookup.companyInfo?.companySubCategory || null,
            classOfCompany: lookup.companyInfo?.classOfCompany || null,
          }
        : null,
    },
  });
}

async function submitPhone({ userId, phone, isdCode, context }) {
  const { user, corporate } = await loadSignupUser(userId);

  if (corporate.signup_step < SIGNUP_STEP.EMAIL_VERIFIED || !corporate.is_email_verified) {
    throw new AppError('Please verify email before adding mobile number', 400);
  }

  const normalizedPhone = normalizePhone(phone);
  const normalizedIsd = normalizeIsd(isdCode);
  const skipMobileOtp = !isIndiaIsd(normalizedIsd);

  const duplicatePhone = await findConflictingUser({
    column: 'phone',
    value: normalizedPhone,
    userId: user.id,
    verifiedFlag: 'is_phone_verified',
    role: 'corporate',
  });

  if (duplicatePhone) {
    throw new AppError('Phone number is already registered', 409);
  }

  // +91 numbers are saved only after OTP verification; others need no OTP.
  await db('users')
    .where({ id: user.id })
    .update({
      phone: skipMobileOtp ? normalizedPhone : null,
      phone_isd_code: normalizedIsd,
      skip_mobile_otp: skipMobileOtp,
      updated_at: db.fn.now(),
    });

  let otpPayload = null;
  let isPhoneVerified = false;

  if (!skipMobileOtp) {
    await db('corporates')
      .where({ id: corporate.id })
      .update({
        signup_step: SIGNUP_STEP.PHONE,
        is_phone_verified: false,
        updated_at: db.fn.now(),
      });

    otpPayload = await issueOtp({
      userId: user.id,
      identifier: normalizedPhone,
      channel: 'phone',
      purpose: OTP_PURPOSE.SIGNUP_PHONE,
    });
  } else {
    isPhoneVerified = true;
    await db('corporates')
      .where({ id: corporate.id })
      .update({
        signup_step: SIGNUP_STEP.PHONE,
        is_phone_verified: true,
        updated_at: db.fn.now(),
      });
  }

  await createAuditLog({
    userId: user.id,
    userRole: 'corporate',
    module: 'auth',
    action: 'update',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    meta: { stage: 'corporate_signup_phone', skipMobileOtp, isdCode: normalizedIsd },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return buildNextStepResponse({
    signupStep: SIGNUP_STEP.PHONE,
    skipMobileOtp,
    userId: user.id,
    signupToken: buildSignupToken(user.id),
    isPhoneVerified,
    isEmailVerified: true,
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

  const pendingPhone = await getPendingOtpIdentifier(user.id, OTP_PURPOSE.SIGNUP_PHONE);
  if (!pendingPhone) {
    throw new AppError('Please submit phone number first', 400);
  }

  await verifyStoredOtp({
    userId: user.id,
    identifier: pendingPhone,
    otp,
    purpose: OTP_PURPOSE.SIGNUP_PHONE,
  });

  const duplicatePhone = await findConflictingUser({
    column: 'phone',
    value: pendingPhone,
    userId: user.id,
    verifiedFlag: 'is_phone_verified',
    role: 'corporate',
  });

  if (duplicatePhone) {
    throw new AppError('Phone number is already registered', 409);
  }

  await db.transaction(async (trx) => {
    await trx('users')
      .where({ id: user.id })
      .update({ phone: pendingPhone, updated_at: trx.fn.now() });

    await trx('corporates')
      .where({ id: corporate.id })
      .update({
        is_phone_verified: true,
        signup_step: SIGNUP_STEP.PHONE,
        updated_at: trx.fn.now(),
      });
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
    signupStep: SIGNUP_STEP.PHONE,
    skipMobileOtp: user.skip_mobile_otp,
    userId: user.id,
    signupToken: buildSignupToken(user.id),
    isPhoneVerified: true,
    isEmailVerified: true,
    extra: {
      phone: pendingPhone,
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

    const pendingPhone = await getPendingOtpIdentifier(user.id, OTP_PURPOSE.SIGNUP_PHONE);
    if (!pendingPhone) {
      throw new AppError('Please submit phone number first', 400);
    }

    await assertResendCooldown(user.id, OTP_PURPOSE.SIGNUP_PHONE);

    otpPayload = await issueOtp({
      userId: user.id,
      identifier: pendingPhone,
      channel: 'phone',
      purpose: OTP_PURPOSE.SIGNUP_PHONE,
    });

    extra = {
      channel: 'phone',
      phone: pendingPhone,
      isdCode: user.phone_isd_code,
      otp: otpPayload,
    };
  } else {
    if (corporate.signup_step !== SIGNUP_STEP.EMAIL) {
      throw new AppError('Email OTP can only be resent while email verification is pending', 400);
    }

    const pendingEmail = await getPendingOtpIdentifier(user.id, OTP_PURPOSE.SIGNUP_EMAIL);
    if (!pendingEmail) {
      throw new AppError('Please submit email first', 400);
    }

    await assertResendCooldown(user.id, OTP_PURPOSE.SIGNUP_EMAIL);

    otpPayload = await issueOtp({
      userId: user.id,
      identifier: pendingEmail,
      channel: 'email',
      purpose: OTP_PURPOSE.SIGNUP_EMAIL,
    });

    extra = {
      channel: 'email',
      email: pendingEmail,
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
    isPhoneVerified: Boolean(corporate.is_phone_verified),
    isEmailVerified: Boolean(corporate.is_email_verified),
    extra,
  });
}

async function submitEmail({ userId, email, context }) {
  const { user, corporate } = await loadSignupUser(userId);
  const normalizedEmail = normalizeEmail(email);

  if (corporate.signup_step < SIGNUP_STEP.GST_DONE) {
    throw new AppError('Please submit GSTIN first', 400);
  }

  const duplicateEmail = await findConflictingUser({
    column: 'email',
    value: normalizedEmail,
    userId: user.id,
    verifiedFlag: 'is_email_verified',
  });

  if (duplicateEmail) {
    throw new AppError('Email is already registered', 409);
  }

  // The email is saved on the user only after OTP verification (see verifyEmailOtp).
  await db.transaction(async (trx) => {
    await trx('users')
      .where({ id: user.id })
      .update({
        email: buildPendingEmail(user.id),
        updated_at: trx.fn.now(),
      });

    await trx('corporates')
      .where({ id: corporate.id })
      .update({
        signup_step: SIGNUP_STEP.EMAIL,
        is_email_verified: false,
        updated_at: trx.fn.now(),
      });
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
    isPhoneVerified: Boolean(corporate.is_phone_verified),
    isEmailVerified: false,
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

  const pendingEmail = await getPendingOtpIdentifier(user.id, OTP_PURPOSE.SIGNUP_EMAIL);
  if (!pendingEmail) {
    throw new AppError('Please submit a valid email first', 400);
  }

  await verifyStoredOtp({
    userId: user.id,
    identifier: pendingEmail,
    otp,
    purpose: OTP_PURPOSE.SIGNUP_EMAIL,
  });

  const duplicateEmail = await findConflictingUser({
    column: 'email',
    value: pendingEmail,
    userId: user.id,
    verifiedFlag: 'is_email_verified',
  });

  if (duplicateEmail) {
    throw new AppError('Email is already registered', 409);
  }

  await db.transaction(async (trx) => {
    await trx('users')
      .where({ id: user.id })
      .update({ email: pendingEmail, updated_at: trx.fn.now() });

    await trx('corporates')
      .where({ id: corporate.id })
      .update({
        is_email_verified: true,
        signup_step: SIGNUP_STEP.EMAIL_VERIFIED,
        updated_at: trx.fn.now(),
      });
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
    isPhoneVerified: Boolean(corporate.is_phone_verified),
    isEmailVerified: true,
    extra: {
      email: pendingEmail,
      isEmailVerified: true,
    },
  });
}

async function setMpin({ userId, mpin, confirmMpin, context }) {
  const { user, corporate } = await loadSignupUser(userId);

  if (corporate.signup_step < SIGNUP_STEP.EMAIL_VERIFIED || !corporate.is_email_verified) {
    throw new AppError('Please verify email before setting M-PIN', 400);
  }

  if (!corporate.is_phone_verified && !user.skip_mobile_otp) {
    throw new AppError('Please verify mobile number before setting M-PIN', 400);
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

  return finalizeSignup({ userId: user.id, context, stage: 'corporate_signup_mpin_and_complete' });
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

  await createAuditLog({
    userId: user.id,
    userRole: 'corporate',
    module: 'auth',
    action: 'create',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    meta: { stage: stage || 'corporate_signup_complete' },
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
    companyName,
    referralCode,
    isMpinSet: true,
  };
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

  const emailVerified = Boolean(corporate.is_email_verified);
  const phoneVerified = Boolean(corporate.is_phone_verified);

  const [pendingEmail, pendingPhone] = await Promise.all([
    emailVerified ? null : getPendingOtpIdentifier(user.id, OTP_PURPOSE.SIGNUP_EMAIL),
    phoneVerified ? null : getPendingOtpIdentifier(user.id, OTP_PURPOSE.SIGNUP_PHONE),
  ]);

  return buildNextStepResponse({
    signupStep: corporate.signup_step,
    skipMobileOtp: user.skip_mobile_otp,
    userId: user.id,
    signupToken: buildSignupToken(user.id),
    isPhoneVerified: phoneVerified,
    isEmailVerified: emailVerified,
    extra: {
      gstin: corporate.gstin || null,
      phone: phoneVerified ? user.phone : null,
      pendingPhone,
      isdCode: user.phone_isd_code,
      email: emailVerified && !isPendingSignupEmail(user.email) ? user.email : null,
      pendingEmail,
      isPhoneVerified: corporate.is_phone_verified,
      isEmailVerified: corporate.is_email_verified,
      isMpinSet: Boolean(user.mpin_hash),
      companyName: corporate.company_name === 'Pending' ? null : corporate.company_name,
    },
  });
}

module.exports = {
  submitGst,
  submitPhone,
  verifyPhoneOtp,
  resendOtp,
  submitEmail,
  verifyEmailOtp,
  setMpin,
  getSignupStatus,
  issueOtp,
  verifyStoredOtp,
  findConflictingUser,
  getPendingOtpIdentifier,
  normalizeEmail,
  normalizePhone,
  normalizeIsd,
};
