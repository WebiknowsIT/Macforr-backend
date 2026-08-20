const { AppError, createAuditLog, db } = require('./shared');
const {
  resolvePublicUploadUrl,
  toStoredUploadPath,
  deleteLocalInvestorLogo,
} = require('../../../shared/middlewares/upload.middleware');

function formatInvestorRow(row) {
  return {
    ...row,
    logo_url: resolvePublicUploadUrl(row.logo_url) || row.logo_url || null,
  };
}

async function listInvestors({ query }) {
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 10), 1);
  const search = String(query.search || '').trim().toLowerCase();
  const offset = (page - 1) * limit;

  let baseQuery = db('investors as i')
    .leftJoin('users as u', 'u.id', 'i.user_id')
    .whereNull('i.deleted_at')
    .whereNull('u.deleted_at');

  if (search) {
    baseQuery = baseQuery.andWhere(function () {
      this.whereRaw('LOWER(u.name) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(u.email) like ?', [`%${search}%`])
        .orWhere('u.phone', 'like', `%${search}%`)
        .orWhereRaw('LOWER(i.pan) like ?', [`%${search}%`]);
    });
  }

  const totalResult = await baseQuery.clone().count('* as count').first();
  const items = await baseQuery
    .clone()
    .select(
      'i.id',
      'i.first_name',
      'i.middle_name',
      'i.last_name',
      'i.pan',
      'i.risk_profile',
      'i.kyc_status',
      'i.status',
      'i.logo_url',
      'u.id as user_id',
      'u.name',
      'u.email',
      'u.phone',
      'i.created_at'
    )
    .orderBy('i.id', 'desc')
    .limit(limit)
    .offset(offset);

  return {
    items: items.map(formatInvestorRow),
    pagination: {
      page,
      limit,
      total: Number(totalResult.count || 0),
    },
  };
}

async function getInvestorDetails(investorId) {
  const investor = await db('investors as i')
    .leftJoin('users as u', 'u.id', 'i.user_id')
    .select(
      'i.id',
      'i.first_name',
      'i.middle_name',
      'i.last_name',
      'i.dob',
      'i.pan',
      'i.aadhaar',
      'i.risk_profile',
      'i.is_email_verified',
      'i.is_phone_verified',
      'i.kyc_status',
      'i.status as investor_status',
      'i.logo_url',
      'i.created_at',
      'i.updated_at',
      'u.id as user_id',
      'u.name',
      'u.email',
      'u.phone',
      'u.role',
      'u.status as user_status'
    )
    .where('i.id', investorId)
    .whereNull('i.deleted_at')
    .whereNull('u.deleted_at')
    .first();

  if (!investor) {
    throw new AppError('Investor not found', 404);
  }

  return formatInvestorRow(investor);
}

async function updateInvestor({ investorId, payload, actor, context }) {
  const existing = await db('investors')
    .where({ id: investorId })
    .whereNull('deleted_at')
    .first();

  if (!existing) {
    throw new AppError('Investor not found', 404);
  }

  const updates = {
    updated_at: db.fn.now(),
    updated_by: actor?.id || null,
  };

  if (payload.logoUrl !== undefined || payload.logo_url !== undefined) {
    const raw = payload.logoUrl !== undefined ? payload.logoUrl : payload.logo_url;
    updates.logo_url = raw ? toStoredUploadPath(String(raw).trim()) || String(raw).trim() : null;
  }

  if (payload.status !== undefined) {
    if (!['active', 'inactive', 'blocked', 'pending'].includes(payload.status)) {
      throw new AppError('Invalid investor status', 400);
    }
    updates.status = payload.status;
  }

  if (payload.riskProfile !== undefined || payload.risk_profile !== undefined) {
    const risk = payload.riskProfile !== undefined ? payload.riskProfile : payload.risk_profile;
    updates.risk_profile = risk ? String(risk).trim() : null;
  }

  await db('investors').where({ id: investorId }).update(updates);

  if (
    updates.logo_url !== undefined &&
    existing.logo_url &&
    existing.logo_url !== updates.logo_url
  ) {
    deleteLocalInvestorLogo(existing.logo_url);
  }

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'admin',
    action: 'update',
    status: 'success',
    referenceId: investorId,
    referenceType: 'investor',
    meta: { stage: 'investor_update' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return getInvestorDetails(investorId);
}

module.exports = {
  getInvestorDetails,
  listInvestors,
  updateInvestor,
};
