const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');
const { resolvePublicUploadUrl } = require('../../../shared/middlewares/upload.middleware');
const {
  changeBankAccount,
  formatBankAccountBlock,
  parseMeta,
} = require('./kyc.service');

function formatDate(value) {
  if (!value) {
    return null;
  }

  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return String(value).slice(0, 10);
  }

  return parsed.toISOString().slice(0, 10);
}

function buildDisplayName(user, investor) {
  const parts = [investor.first_name, investor.middle_name, investor.last_name]
    .map((part) => String(part || '').trim())
    .filter(Boolean);

  if (parts.length) {
    return parts.join(' ');
  }

  return user.name || null;
}

function formatPersonalDetailsBlock(user, investor) {
  return {
    key: 'personalDetails',
    title: 'Personal Details',
    subtitle: 'Edit your name & DOB',
    name: buildDisplayName(user, investor),
    firstName: investor.first_name || null,
    middleName: investor.middle_name || null,
    lastName: investor.last_name || null,
    email: user.email || null,
    phone: user.phone || null,
    dob: formatDate(investor.dob),
  };
}

function formatDematAccountBlock(demat, req) {
  if (!demat?.verified) {
    return {
      key: 'dematAccount',
      title: 'Demat Account',
      subtitle: 'Manage demat account',
      linked: false,
      dematAccountNumber: null,
      cmlUrl: null,
      kraAuthority: null,
      kraStatus: null,
      documentLink: null,
      verifiedAt: null,
    };
  }

  return {
    key: 'dematAccount',
    title: 'Demat Account',
    subtitle: 'Manage demat account',
    linked: true,
    dematAccountNumber: demat.dematAccountNumber || null,
    cmlUrl: resolvePublicUploadUrl(demat.cmlUrl, req),
    kraAuthority: demat.kraAuthority || null,
    kraStatus: demat.kraStatus ?? null,
    documentLink: demat.documentLink || null,
    verifiedAt: demat.verifiedAt || null,
  };
}

function formatPanCardBlock(investor) {
  return {
    key: 'panCard',
    title: 'PAN Card',
    subtitle: 'PAN & tax info',
    pan: investor.pan || null,
    panType: investor.pan_type || null,
    cin: investor.cin || null,
    nextFlow: investor.pan_type || null,
  };
}

async function loadInvestorProfileContext(userId) {
  const user = await db('users')
    .where({ id: userId, role: 'investor' })
    .whereNull('deleted_at')
    .first();

  if (!user) {
    throw new AppError('Investor user not found', 404);
  }

  if (user.status && user.status !== 'active') {
    throw new AppError('User account is not active', 403);
  }

  const investor = await db('investors')
    .where({ user_id: user.id })
    .whereNull('deleted_at')
    .first();

  if (!investor) {
    throw new AppError('Investor profile not found', 404);
  }

  const kycRequest = await db('kyc_requests')
    .where({ user_id: user.id, user_type: 'investor' })
    .whereNull('deleted_at')
    .orderBy('id', 'desc')
    .first();

  return {
    user,
    investor,
    meta: parseMeta(kycRequest?.meta),
  };
}

async function getProfile(userId, req) {
  const { user, investor, meta } = await loadInvestorProfileContext(userId);

  return {
    id: user.id,
    investorId: investor.id,
    role: user.role,
    status: user.status,
    referralCode: user.referral_code || null,
    referredByUserId: user.referred_by_user_id || null,
    kycStatus: investor.kyc_status || 'pending',
    personalDetails: formatPersonalDetailsBlock(user, investor),
    bankAccount: formatBankAccountBlock(meta.bank),
    dematAccount: formatDematAccountBlock(meta.demat, req),
    panCard: formatPanCardBlock(investor),
  };
}

module.exports = {
  getProfile,
  changeBankAccount,
};
