const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');
const { createAuditLog } = require('../../../shared/utils/auditLogger');
const signupService = require('./signup.service');
const { loadCorporateByUserId } = require('./profile.service');

const CHANGE_TYPES = {
  login_email: { purpose: 'change_login_email', kind: 'email', label: 'Login email' },
  login_phone: { purpose: 'change_login_phone', kind: 'phone', label: 'Login mobile number' },
  business_email: { purpose: 'change_business_email', kind: 'email', label: 'Business email' },
  business_phone: { purpose: 'change_business_phone', kind: 'phone', label: 'Business mobile number' },
};

const INDIA_ISD = '+91';

function resolveChangeType(type) {
  const key = String(type || '').trim().toLowerCase();
  const config = CHANGE_TYPES[key];

  if (!config) {
    throw new AppError(`type must be one of: ${Object.keys(CHANGE_TYPES).join(', ')}`, 400);
  }

  return { key, ...config };
}

// Phone OTP identifiers carry the ISD so verify knows which country code to save.
function encodePhoneIdentifier(isd, phone) {
  return `${isd}:${phone}`;
}

function decodePhoneIdentifier(identifier) {
  const [isd, phone] = String(identifier || '').split(':');
  if (!isd || !phone) {
    throw new AppError('Please request a new OTP', 400);
  }
  return { isd, phone };
}

function maskEmail(email) {
  const [local, domain] = String(email || '').split('@');
  if (!local || !domain) return null;
  return `${local.slice(0, 2)}${'*'.repeat(Math.max(local.length - 2, 1))}@${domain}`;
}

function maskPhone(phone) {
  const digits = String(phone || '');
  return digits ? `${'*'.repeat(Math.max(digits.length - 4, 0))}${digits.slice(-4)}` : null;
}

function formatContacts(user, corporate) {
  return {
    loginEmail: user.email || null,
    loginPhone: user.phone || null,
    loginPhoneIsdCode: user.phone_isd_code || INDIA_ISD,
    businessEmail: corporate.business_email || null,
    businessPhone: corporate.contact_phone || null,
    businessPhoneIsdCode: corporate.contact_phone_isd || null,
  };
}

function getCurrentValue(typeKey, user, corporate) {
  switch (typeKey) {
    case 'login_email':
      return { value: user.email };
    case 'login_phone':
      return { value: user.phone, isd: user.phone_isd_code || INDIA_ISD };
    case 'business_email':
      return { value: corporate.business_email };
    case 'business_phone':
      return { value: corporate.contact_phone, isd: corporate.contact_phone_isd || INDIA_ISD };
    default:
      return { value: null };
  }
}

async function assertLoginValueAvailable(typeKey, value, userId) {
  if (typeKey === 'login_email') {
    const conflict = await signupService.findConflictingUser({
      column: 'email',
      value,
      userId,
      verifiedFlag: 'is_email_verified',
    });
    if (conflict) {
      throw new AppError('Email is already registered', 409);
    }
  }

  if (typeKey === 'login_phone') {
    const conflict = await signupService.findConflictingUser({
      column: 'phone',
      value,
      userId,
      verifiedFlag: 'is_phone_verified',
      role: 'corporate',
    });
    if (conflict) {
      throw new AppError('Phone number is already registered', 409);
    }
  }
}

async function requestChangeOtp({ userId, payload, context }) {
  const changeType = resolveChangeType(payload.type);
  const { user, corporate } = await loadCorporateByUserId(userId);
  const current = getCurrentValue(changeType.key, user, corporate);

  let identifier;
  let channel;
  let deliverTo;
  let newValue;

  if (changeType.kind === 'email') {
    newValue = signupService.normalizeEmail(payload.email);

    if (String(current.value || '').trim().toLowerCase() === newValue) {
      throw new AppError(`${changeType.label} is already ${newValue}`, 400);
    }

    identifier = newValue;
    channel = 'email';
    deliverTo = newValue;
  } else {
    const isd = signupService.normalizeIsd(payload.countryCode || payload.isdCode || INDIA_ISD);
    newValue = signupService.normalizePhone(payload.phone);

    if (String(current.value || '') === newValue && current.isd === isd) {
      throw new AppError(`${changeType.label} is already ${isd} ${newValue}`, 400);
    }

    identifier = encodePhoneIdentifier(isd, newValue);

    // SMS reaches Indian numbers only; international numbers are confirmed via login email.
    if (isd === INDIA_ISD) {
      channel = 'phone';
      deliverTo = newValue;
    } else {
      if (!user.email) {
        throw new AppError('Add a login email before changing to an international number', 400);
      }
      channel = 'email';
      deliverTo = user.email;
    }
  }

  await assertLoginValueAvailable(changeType.key, newValue, user.id);

  const otpPayload = await signupService.issueOtp({
    userId: user.id,
    identifier,
    channel,
    purpose: changeType.purpose,
    deliverTo,
  });

  await createAuditLog({
    userId: user.id,
    userRole: 'corporate',
    module: 'corporate',
    action: 'update',
    status: 'success',
    referenceId: corporate.id,
    referenceType: 'corporate',
    meta: { stage: 'contact_change_otp_requested', type: changeType.key, channel },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    type: changeType.key,
    otpSentVia: channel === 'phone' ? 'sms' : 'email',
    otpSentTo: channel === 'phone' ? maskPhone(deliverTo) : maskEmail(deliverTo),
    ...otpPayload,
  };
}

async function verifyChangeOtp({ userId, payload, context }) {
  const changeType = resolveChangeType(payload.type);
  const otp = String(payload.otp || '').trim();

  if (!otp) {
    throw new AppError('otp is required', 400);
  }

  const { user, corporate } = await loadCorporateByUserId(userId);
  const identifier = await signupService.getPendingOtpIdentifier(user.id, changeType.purpose);

  if (!identifier) {
    throw new AppError('Please request an OTP first', 400);
  }

  await signupService.verifyStoredOtp({
    userId: user.id,
    identifier,
    otp,
    purpose: changeType.purpose,
  });

  const phoneParts = changeType.kind === 'phone' ? decodePhoneIdentifier(identifier) : null;
  const newValue = phoneParts ? phoneParts.phone : identifier;

  await assertLoginValueAvailable(changeType.key, newValue, user.id);

  await db.transaction(async (trx) => {
    if (changeType.key === 'login_email') {
      await trx('users')
        .where({ id: user.id })
        .update({ email: newValue, updated_at: trx.fn.now() });
      await trx('corporates')
        .where({ id: corporate.id })
        .update({ is_email_verified: true, updated_at: trx.fn.now() });
    } else if (changeType.key === 'login_phone') {
      await trx('users')
        .where({ id: user.id })
        .update({
          phone: newValue,
          phone_isd_code: phoneParts.isd,
          skip_mobile_otp: phoneParts.isd !== INDIA_ISD,
          updated_at: trx.fn.now(),
        });
      await trx('corporates')
        .where({ id: corporate.id })
        .update({ is_phone_verified: true, updated_at: trx.fn.now() });
    } else if (changeType.key === 'business_email') {
      await trx('corporates')
        .where({ id: corporate.id })
        .update({ business_email: newValue, updated_at: trx.fn.now() });
    } else {
      await trx('corporates')
        .where({ id: corporate.id })
        .update({
          contact_phone: newValue,
          contact_phone_isd: phoneParts.isd,
          updated_at: trx.fn.now(),
        });
    }
  });

  await createAuditLog({
    userId: user.id,
    userRole: 'corporate',
    module: 'corporate',
    action: 'update',
    status: 'success',
    referenceId: corporate.id,
    referenceType: 'corporate',
    meta: { stage: 'contact_changed', type: changeType.key },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  const updated = await loadCorporateByUserId(userId);

  return {
    type: changeType.key,
    contacts: formatContacts(updated.user, updated.corporate),
  };
}

async function getContacts({ userId }) {
  const { user, corporate } = await loadCorporateByUserId(userId);
  return { contacts: formatContacts(user, corporate) };
}

module.exports = {
  CHANGE_TYPES,
  requestChangeOtp,
  verifyChangeOtp,
  getContacts,
};
