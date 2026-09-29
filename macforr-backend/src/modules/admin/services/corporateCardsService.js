const { AppError, createAuditLog, db } = require('./shared');
const {
  formatAdminCorporateCard,
  normalizeCorporateCardPayload,
} = require('../../../shared/utils/corporateCardFormatter');
const { parseJsonObject, parseJsonArray } = require('../../../shared/utils/loanFormatter');
const { resolvePublicUploadUrl } = require('../../../shared/middlewares/upload.middleware');

async function getApplicationStatsByCardIds(cardIds) {
  if (!cardIds.length) return {};

  const rows = await db('corporate_card_applications')
    .whereIn('corporate_card_id', cardIds)
    .whereNull('deleted_at')
    .groupBy('corporate_card_id')
    .select('corporate_card_id')
    .select(db.raw('COUNT(*) as total'))
    .select(
      db.raw("SUM(CASE WHEN status = 'assigned' THEN 1 ELSE 0 END) as assigned")
    );

  return rows.reduce((acc, row) => {
    acc[row.corporate_card_id] = {
      total: Number(row.total || 0),
      assigned: Number(row.assigned || 0),
    };
    return acc;
  }, {});
}

async function listActiveCardOptions() {
  const rows = await db('corporate_cards')
    .whereNull('deleted_at')
    .where('status', 'active')
    .select('id', 'bank', 'subtitle', 'logo_text', 'logo_url', 'card_image_url')
    .orderBy('display_order', 'asc')
    .orderBy('bank', 'asc');

  return rows.map((row) => ({
    id: row.id,
    label: `${row.bank} — ${row.subtitle}`,
    bank: row.bank,
    subtitle: row.subtitle,
    logoText: row.logo_text || null,
    logoUrl: resolvePublicUploadUrl(row.logo_url) || null,
    cardImageUrl: resolvePublicUploadUrl(row.card_image_url) || null,
  }));
}

async function listCards({ query }) {
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 10), 1);
  const search = String(query.search || '').trim().toLowerCase();
  const status = String(query.status || '').trim();
  const offset = (page - 1) * limit;

  let baseQuery = db('corporate_cards').whereNull('deleted_at');

  if (search) {
    baseQuery = baseQuery.andWhere(function searchFilter() {
      this.whereRaw('LOWER(bank) like ?', [`%${search}%`]).orWhereRaw(
        'LOWER(subtitle) like ?',
        [`%${search}%`]
      );
    });
  }

  if (status) {
    baseQuery = baseQuery.andWhere('status', status);
  }

  const totalResult = await baseQuery.clone().count('* as count').first();
  const rows = await baseQuery
    .clone()
    .orderBy('display_order', 'asc')
    .orderBy('id', 'desc')
    .limit(limit)
    .offset(offset);

  const statsMap = await getApplicationStatsByCardIds(rows.map((row) => row.id));

  return {
    items: rows.map((row) => formatAdminCorporateCard(row, statsMap[row.id])),
    pagination: { page, limit, total: Number(totalResult.count || 0) },
  };
}

async function getCardById(cardId) {
  const row = await db('corporate_cards').where({ id: cardId }).whereNull('deleted_at').first();

  if (!row) {
    throw new AppError('Corporate card not found', 404);
  }

  const statsMap = await getApplicationStatsByCardIds([row.id]);
  return formatAdminCorporateCard(row, statsMap[row.id]);
}

async function addCard({ payload, actor, context }) {
  if (!payload.bank || !payload.subtitle) {
    throw new AppError('bank and subtitle are required', 400);
  }

  const data = normalizeCorporateCardPayload(payload);
  const [row] = await db('corporate_cards')
    .insert({
      ...data,
      created_by: actor.id,
      updated_by: actor.id,
      created_at: db.fn.now(),
      updated_at: db.fn.now(),
    })
    .returning('*');

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'corporate_cards',
    action: 'create',
    status: 'success',
    referenceId: row.id,
    referenceType: 'corporate_card',
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return formatAdminCorporateCard(row, { total: 0, assigned: 0 });
}

async function updateCard({ cardId, payload, actor, context }) {
  const existing = await db('corporate_cards').where({ id: cardId }).whereNull('deleted_at').first();

  if (!existing) {
    throw new AppError('Corporate card not found', 404);
  }

  const data = normalizeCorporateCardPayload(payload, existing);
  const [row] = await db('corporate_cards')
    .where({ id: cardId })
    .update({ ...data, updated_by: actor.id, updated_at: db.fn.now() })
    .returning('*');

  const statsMap = await getApplicationStatsByCardIds([row.id]);

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'corporate_cards',
    action: 'update',
    status: 'success',
    referenceId: row.id,
    referenceType: 'corporate_card',
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return formatAdminCorporateCard(row, statsMap[row.id]);
}

async function deleteCard({ cardId, actor, context }) {
  const existing = await db('corporate_cards').where({ id: cardId }).whereNull('deleted_at').first();

  if (!existing) {
    throw new AppError('Corporate card not found', 404);
  }

  await db('corporate_cards')
    .where({ id: cardId })
    .update({ deleted_at: db.fn.now(), updated_by: actor.id, updated_at: db.fn.now() });

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'corporate_cards',
    action: 'delete',
    status: 'success',
    referenceId: cardId,
    referenceType: 'corporate_card',
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });
}

function formatAdminApplication(row) {
  const meta = parseJsonObject(row.meta) || {};

  return {
    id: row.id,
    referenceCode: row.reference_code,
    status: row.status,
    corporateCardId: row.corporate_card_id,
    bank: row.bank,
    subtitle: row.subtitle,
    creditLimit: row.credit_limit,
    annualFee: row.annual_fee,
    applicantName: row.applicant_name,
    email: row.email,
    phone: row.phone,
    companyName: row.company_name,
    corporateId: row.corporate_id,
    kycStatus: row.kyc_status,
    signupStep: row.signup_step,
    signupCompleted: Number(row.signup_step || 0) >= 6,
    authorizedProfileShare: row.authorized_profile_share,
    eligibilityNote: row.eligibility_note,
    rejectionReason: row.rejection_reason,
    eligibilitySnapshot: meta.eligibilitySnapshot || null,
    appliedAt: row.created_at,
    reviewedAt: row.reviewed_at,
    assignedAt: row.assigned_at,
  };
}

async function listApplications({ query }) {
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 10), 1);
  const search = String(query.search || '').trim().toLowerCase();
  const status = String(query.status || '').trim();
  const cardId = query.cardId ? Number(query.cardId) : null;
  const offset = (page - 1) * limit;

  let baseQuery = db('corporate_card_applications as app')
    .leftJoin('users as u', 'u.id', 'app.user_id')
    .leftJoin('corporates as c', 'c.id', 'app.corporate_id')
    .leftJoin('corporate_cards as card', 'card.id', 'app.corporate_card_id')
    .whereNull('app.deleted_at');

  if (cardId) baseQuery = baseQuery.andWhere('app.corporate_card_id', cardId);
  if (status) baseQuery = baseQuery.andWhere('app.status', status);

  if (search) {
    baseQuery = baseQuery.andWhere(function searchFilter() {
      this.whereRaw('LOWER(u.name) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(u.email) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(c.company_name) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(app.reference_code) like ?', [`%${search}%`]);
    });
  }

  const totalResult = await baseQuery.clone().count('app.id as count').first();

  const statusCountsRows = await db('corporate_card_applications')
    .whereNull('deleted_at')
    .modify((queryBuilder) => {
      if (cardId) queryBuilder.andWhere('corporate_card_id', cardId);
    })
    .groupBy('status')
    .select('status')
    .count('* as count');

  const statusCounts = {
    all: 0,
    applied: 0,
    under_review: 0,
    assigned: 0,
    rejected: 0,
  };

  statusCountsRows.forEach((row) => {
    const count = Number(row.count || 0);
    statusCounts.all += count;
    if (statusCounts[row.status] != null) {
      statusCounts[row.status] += count;
    }
  });

  const rows = await baseQuery
    .clone()
    .select(
      'app.*',
      'u.name as applicant_name',
      'u.email',
      'u.phone',
      'c.company_name',
      'c.kyc_status',
      'c.signup_step',
      'card.bank',
      'card.subtitle',
      'card.credit_limit',
      'card.annual_fee'
    )
    .orderBy('app.id', 'desc')
    .limit(limit)
    .offset(offset);

  return {
    statusCounts,
    items: rows.map(formatAdminApplication),
    pagination: { page, limit, total: Number(totalResult.count || 0) },
  };
}

async function listApplicationsByCardId({ cardId, query }) {
  return listApplications({ query: { ...query, cardId: String(cardId) } });
}

async function getApplicationById(applicationId) {
  const row = await db('corporate_card_applications as app')
    .leftJoin('users as u', 'u.id', 'app.user_id')
    .leftJoin('corporates as c', 'c.id', 'app.corporate_id')
    .leftJoin('corporate_cards as card', 'card.id', 'app.corporate_card_id')
    .where('app.id', applicationId)
    .whereNull('app.deleted_at')
    .select(
      'app.*',
      'u.name as applicant_name',
      'u.email',
      'u.phone',
      'c.company_name',
      'c.kyc_status',
      'c.signup_step',
      'c.registration_number',
      'c.company_type',
      'card.bank',
      'card.subtitle',
      'card.credit_limit',
      'card.annual_fee',
      'card.eligibility'
    )
    .first();

  if (!row) {
    throw new AppError('Corporate card application not found', 404);
  }

  return {
    ...formatAdminApplication(row),
    cardEligibilityRequirements: parseJsonArray(row.eligibility),
    companyProfile: {
      registrationNumber: row.registration_number,
      companyType: row.company_type,
      kycStatus: row.kyc_status,
      signupCompleted: Number(row.signup_step || 0) >= 6,
    },
  };
}

async function reviewApplication({ applicationId, payload, actor, context }) {
  const allowed = ['under_review', 'assigned', 'rejected'];
  const status = payload.status;

  if (!status || !allowed.includes(status)) {
    throw new AppError(`status must be one of: ${allowed.join(', ')}`, 400);
  }

  const existing = await db('corporate_card_applications')
    .where({ id: applicationId })
    .whereNull('deleted_at')
    .first();

  if (!existing) {
    throw new AppError('Corporate card application not found', 404);
  }

  if (['assigned', 'rejected', 'cancelled'].includes(existing.status)) {
    throw new AppError('Application has already been finalized', 409);
  }

  const updateData = {
    status,
    updated_by: actor.id,
    updated_at: db.fn.now(),
    eligibility_note: payload.eligibilityNote ?? payload.eligibility_note ?? existing.eligibility_note,
  };

  if (status === 'under_review') {
    updateData.reviewed_by = actor.id;
    updateData.reviewed_at = db.fn.now();
  }

  if (status === 'assigned') {
    updateData.assigned_by = actor.id;
    updateData.assigned_at = db.fn.now();
    updateData.reviewed_by = actor.id;
    updateData.reviewed_at = db.fn.now();
  }

  if (status === 'rejected') {
    if (!payload.rejectionReason && !payload.rejection_reason) {
      throw new AppError('rejectionReason is required when rejecting an application', 400);
    }
    updateData.rejection_reason = payload.rejectionReason || payload.rejection_reason;
    updateData.reviewed_by = actor.id;
    updateData.reviewed_at = db.fn.now();
  }

  await db('corporate_card_applications').where({ id: applicationId }).update(updateData);

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'corporate_card_applications',
    action: 'update',
    status: 'success',
    referenceId: applicationId,
    referenceType: 'corporate_card_application',
    meta: { status },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return getApplicationById(applicationId);
}

module.exports = {
  listCards,
  listActiveCardOptions,
  getCardById,
  addCard,
  updateCard,
  deleteCard,
  listApplications,
  listApplicationsByCardId,
  getApplicationById,
  reviewApplication,
};
