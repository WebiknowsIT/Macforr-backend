const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');
const { createAuditLog } = require('../../../shared/utils/auditLogger');
const {
  formatCorporateCardRow,
  mapApplicationStatusForCorporate,
  buildCardApplicationProgress,
} = require('../../../shared/utils/corporateCardFormatter');
const { parseJsonObject } = require('../../../shared/utils/loanFormatter');
const { resolvePublicUploadUrl } = require('../../../shared/middlewares/upload.middleware');

async function loadCorporateByUserId(userId) {
  const corporate = await db('corporates')
    .where({ user_id: userId })
    .whereNull('deleted_at')
    .first();

  if (!corporate) {
    throw new AppError('Corporate profile not found', 404);
  }

  return corporate;
}

async function loadUserById(userId) {
  const user = await db('users').where({ id: userId }).whereNull('deleted_at').first();
  if (!user) throw new AppError('User not found', 404);
  return user;
}

function applyListFilters(baseQuery, filters) {
  let query = baseQuery;

  if (filters.bank) query = query.andWhere('bank', filters.bank);
  if (filters.recommendedOnly) query = query.andWhere('recommended', true);
  if (filters.search) {
    query = query.andWhere(function searchFilter() {
      this.whereRaw('LOWER(bank) like ?', [`%${filters.search}%`]).orWhereRaw(
        'LOWER(subtitle) like ?',
        [`%${filters.search}%`]
      );
    });
  }

  return query;
}

function sortCardRows(rows, sort) {
  const items = [...rows];

  switch (sort) {
    case 'bank':
      return items.sort((a, b) => a.bank.localeCompare(b.bank));
    case 'annualFee':
      return items.sort((a, b) => Number(b.annual_fee_amount || 0) - Number(a.annual_fee_amount || 0));
    case 'creditLimit':
      return items.sort(
        (a, b) => Number(b.credit_limit_amount || 0) - Number(a.credit_limit_amount || 0)
      );
    case 'recommended':
    default:
      return items.sort(
        (a, b) => Number(b.recommended) - Number(a.recommended) || a.display_order - b.display_order
      );
  }
}

async function getFilters() {
  const banks = await db('corporate_cards')
    .whereNull('deleted_at')
    .where('status', 'active')
    .distinct('bank')
    .orderBy('bank', 'asc');

  const bankRows = await db('corporate_cards')
    .whereNull('deleted_at')
    .where('status', 'active')
    .select('bank', 'logo_text', 'logo_url')
    .groupBy('bank', 'logo_text', 'logo_url');

  return {
    banks: bankRows.map((row) => ({
      label: row.bank,
      value: row.bank,
      logoText: row.logo_text || null,
      logoUrl: resolvePublicUploadUrl(row.logo_url) || null,
    })),
    sortOptions: ['recommended', 'creditLimit', 'annualFee', 'bank'],
  };
}

async function listCards({ query }) {
  const filters = {
    bank: String(query.bank || '').trim() || null,
    search: String(query.search || '').trim().toLowerCase() || null,
    recommendedOnly: String(query.recommended || '').trim() === 'true',
  };
  const sort = String(query.sort || 'recommended').trim();

  let baseQuery = db('corporate_cards').whereNull('deleted_at').where('status', 'active');
  baseQuery = applyListFilters(baseQuery, filters);

  const rows = await baseQuery.clone().orderBy('display_order', 'asc');
  const sorted = sortCardRows(rows, sort);

  return {
    heading: 'Smart Spending for Modern Businesses',
    items: sorted.map((row) => formatCorporateCardRow(row, { summary: true })),
    total: sorted.length,
  };
}

async function getCardById({ cardId }) {
  const row = await db('corporate_cards')
    .where({ id: cardId })
    .whereNull('deleted_at')
    .where('status', 'active')
    .first();

  if (!row) {
    throw new AppError('Corporate card not found', 404);
  }

  return formatCorporateCardRow(row);
}

async function compareCards({ payload }) {
  const cardIds = payload.cardIds || payload.ids;

  if (!Array.isArray(cardIds) || cardIds.length < 2) {
    throw new AppError('cardIds array with at least 2 ids is required', 400);
  }

  const rows = await db('corporate_cards')
    .whereIn('id', cardIds)
    .whereNull('deleted_at')
    .where('status', 'active');

  if (rows.length !== cardIds.length) {
    throw new AppError('One or more corporate cards not found', 404);
  }

  const cards = rows.map((row) => formatCorporateCardRow(row));

  return {
    cards,
    comparison: {
      creditLimit: cards.map((card) => ({ id: card.id, value: card.creditLimit })),
      joiningFee: cards.map((card) => ({ id: card.id, value: card.joiningFee })),
      annualFee: cards.map((card) => ({ id: card.id, value: card.annualFee })),
      rewards: cards.map((card) => ({ id: card.id, value: card.rewards })),
      loungeAccess: cards.map((card) => ({ id: card.id, value: card.loungeAccess })),
      employeeCards: cards.map((card) => ({ id: card.id, value: card.employeeCards })),
      expenseControls: cards.map((card) => ({ id: card.id, value: card.expenseControls })),
    },
  };
}

async function generateReferenceCode() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const year = now.getFullYear();
  const prefix = `CC-${month}-${year}`;

  const latest = await db('corporate_card_applications')
    .whereRaw('reference_code like ?', [`${prefix}-%`])
    .orderBy('id', 'desc')
    .first();

  let sequence = 1;
  if (latest?.reference_code) {
    sequence = Number(latest.reference_code.split('-').pop() || 0) + 1;
  }

  return `${prefix}-${String(sequence).padStart(4, '0')}`;
}

async function buildEligibilitySnapshot(corporate, user) {
  return {
    companyName: corporate.company_name,
    ownerName: user.name,
    email: user.email,
    phone: user.phone,
    kycStatus: corporate.kyc_status,
    signupCompleted: Number(corporate.signup_step || 0) >= 6,
    registrationNumber: corporate.registration_number,
    companyType: corporate.company_type,
  };
}

async function applyForCard({ userId, cardId, payload, context }) {
  const corporate = await loadCorporateByUserId(userId);
  const user = await loadUserById(userId);

  const card = await db('corporate_cards')
    .where({ id: cardId })
    .whereNull('deleted_at')
    .where('status', 'active')
    .first();

  if (!card) {
    throw new AppError('Corporate card not found', 404);
  }

  if (payload.authorizeProfileShare !== true && payload.authorizedProfileShare !== true) {
    throw new AppError('authorizeProfileShare must be true to submit application', 400);
  }

  const pending = await db('corporate_card_applications')
    .where({
      corporate_id: corporate.id,
      corporate_card_id: card.id,
    })
    .whereIn('status', ['applied', 'under_review'])
    .whereNull('deleted_at')
    .first();

  if (pending) {
    throw new AppError('You already have a pending application for this card', 409);
  }

  const eligibilitySnapshot = await buildEligibilitySnapshot(corporate, user);
  const referenceCode = await generateReferenceCode();

  const [application] = await db('corporate_card_applications')
    .insert({
      corporate_card_id: card.id,
      user_id: userId,
      corporate_id: corporate.id,
      reference_code: referenceCode,
      status: 'applied',
      authorized_profile_share: true,
      meta: JSON.stringify({ eligibilitySnapshot }),
      created_by: userId,
      updated_by: userId,
      created_at: db.fn.now(),
      updated_at: db.fn.now(),
    })
    .returning('*');

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'corporate_cards',
    action: 'create',
    status: 'success',
    referenceId: application.id,
    referenceType: 'corporate_card_application',
    meta: { cardId: card.id, referenceCode },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return formatApplicationResponse(application, card, user, corporate);
}

function formatApplicationSummary(application, card) {
  return {
    id: application.id,
    referenceCode: application.reference_code,
    cardId: application.corporate_card_id,
    bank: card.bank,
    subtitle: card.subtitle,
    creditLimit: card.credit_limit,
    annualFee: card.annual_fee,
    status: mapApplicationStatusForCorporate(application.status),
    rawStatus: application.status,
    appliedAt: application.created_at,
  };
}

function formatApplicationResponse(application, card, user, corporate) {
  const summary = formatApplicationSummary(application, card);

  return {
    ...summary,
    message: 'Application Submitted Successfully!',
    card: formatCorporateCardRow(card, { summary: true }),
    review: {
      companyName: corporate.company_name,
      ownerName: user.name,
      email: user.email,
      phone: user.phone,
      bank: card.bank,
      subtitle: card.subtitle,
      creditLimit: card.credit_limit,
      annualFee: card.annual_fee,
      authorizedProfileShare: application.authorized_profile_share,
    },
    progressTracker: buildCardApplicationProgress(application.status),
  };
}

async function listApplications({ userId, query }) {
  const corporate = await loadCorporateByUserId(userId);
  const statusFilter = String(query.status || 'all').trim().toLowerCase();

  let baseQuery = db('corporate_card_applications as app')
    .leftJoin('corporate_cards as card', 'card.id', 'app.corporate_card_id')
    .where('app.corporate_id', corporate.id)
    .whereNull('app.deleted_at');

  if (statusFilter && statusFilter !== 'all') {
    const statusMap = {
      pending: 'applied',
      in_review: 'under_review',
      assigned: 'assigned',
      rejected: 'rejected',
      cancelled: 'cancelled',
    };
    baseQuery = baseQuery.andWhere('app.status', statusMap[statusFilter] || statusFilter);
  }

  const rows = await baseQuery
    .clone()
    .select('app.*', 'card.bank', 'card.subtitle', 'card.credit_limit', 'card.annual_fee')
    .orderBy('app.id', 'desc');

  const statusCountsRows = await db('corporate_card_applications')
    .where({ corporate_id: corporate.id })
    .whereNull('deleted_at')
    .groupBy('status')
    .select('status')
    .count('* as count');

  const statusCounts = { all: 0, pending: 0, in_review: 0, assigned: 0, rejected: 0, cancelled: 0 };
  statusCountsRows.forEach((row) => {
    const key = mapApplicationStatusForCorporate(row.status);
    statusCounts.all += Number(row.count || 0);
    if (statusCounts[key] != null) statusCounts[key] += Number(row.count || 0);
  });

  return {
    statusCounts,
    items: rows.map((row) =>
      formatApplicationSummary(row, {
        bank: row.bank,
        subtitle: row.subtitle,
        credit_limit: row.credit_limit,
        annual_fee: row.annual_fee,
      })
    ),
    total: rows.length,
  };
}

async function getApplicationById({ userId, applicationId }) {
  const corporate = await loadCorporateByUserId(userId);
  const user = await loadUserById(userId);

  const row = await db('corporate_card_applications as app')
    .leftJoin('corporate_cards as card', 'card.id', 'app.corporate_card_id')
    .where('app.id', applicationId)
    .where('app.corporate_id', corporate.id)
    .whereNull('app.deleted_at')
    .select(
      'app.id',
      'app.corporate_card_id',
      'app.reference_code',
      'app.status',
      'app.authorized_profile_share',
      'app.rejection_reason',
      'app.eligibility_note',
      'app.created_at',
      'app.assigned_at',
      'app.meta',
      'card.bank',
      'card.subtitle',
      'card.credit_limit',
      'card.annual_fee',
      'card.logo_url',
      'card.card_image_url',
      'card.logo_text',
      'card.network',
      'card.employee_cards',
      'card.rewards',
      'card.travel_benefits',
      'card.lounge_access',
      'card.expense_controls',
      'card.reporting_dashboard',
      'card.intl_banking',
      'card.recommended',
      'card.best_for',
      'card.quick_benefits',
      'card.features',
      'card.rewards_benefits',
      'card.charges_fees',
      'card.eligibility',
      'card.documents',
      'card.display_order',
      'card.created_at as card_created_at',
      'card.updated_at as card_updated_at'
    )
    .first();

  if (!row) {
    throw new AppError('Corporate card application not found', 404);
  }

  const application = {
    id: row.id,
    corporate_card_id: row.corporate_card_id,
    reference_code: row.reference_code,
    status: row.status,
    authorized_profile_share: row.authorized_profile_share,
    rejection_reason: row.rejection_reason,
    eligibility_note: row.eligibility_note,
    created_at: row.created_at,
    assigned_at: row.assigned_at,
  };

  const card = {
    id: row.corporate_card_id,
    bank: row.bank,
    subtitle: row.subtitle,
    credit_limit: row.credit_limit,
    annual_fee: row.annual_fee,
    logo_url: resolvePublicUploadUrl(row.logo_url),
    card_image_url: resolvePublicUploadUrl(row.card_image_url),
    logo_text: row.logo_text,
    network: row.network,
    employee_cards: row.employee_cards,
    rewards: row.rewards,
    travel_benefits: row.travel_benefits,
    lounge_access: row.lounge_access,
    expense_controls: row.expense_controls,
    reporting_dashboard: row.reporting_dashboard,
    intl_banking: row.intl_banking,
    recommended: row.recommended,
    best_for: row.best_for,
    quick_benefits: row.quick_benefits,
    features: row.features,
    rewards_benefits: row.rewards_benefits,
    charges_fees: row.charges_fees,
    eligibility: row.eligibility,
    documents: row.documents,
    display_order: row.display_order,
    created_at: row.card_created_at,
    updated_at: row.card_updated_at,
  };

  const meta = parseJsonObject(row.meta) || {};

  return {
    ...formatApplicationResponse(application, card, user, corporate),
    eligibilityNote: application.eligibility_note,
    rejectionReason: application.rejection_reason,
    eligibilitySnapshot: meta.eligibilitySnapshot || null,
  };
}

const CANCELLABLE_STATUSES = new Set(['applied', 'under_review']);

async function cancelApplication({ userId, applicationId, payload = {}, context }) {
  const corporate = await loadCorporateByUserId(userId);
  const id = Number(applicationId);

  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Valid application id is required', 400);
  }

  const row = await db('corporate_card_applications')
    .where({ id, corporate_id: corporate.id })
    .whereNull('deleted_at')
    .first();

  if (!row) {
    throw new AppError('Corporate card application not found', 404);
  }

  if (row.status === 'cancelled') {
    throw new AppError('Corporate card application is already cancelled', 400);
  }

  if (!CANCELLABLE_STATUSES.has(row.status)) {
    throw new AppError('Only pending or in-review card applications can be cancelled', 400);
  }

  const reason = String(payload.reason || payload.cancellationReason || '').trim() || null;
  const previousMeta = parseJsonObject(row.meta) || {};
  const nextMeta = {
    ...previousMeta,
    cancelledByUserId: userId,
    cancelledAt: new Date().toISOString(),
    cancellationReason: reason,
  };

  await db('corporate_card_applications')
    .where({ id: row.id })
    .update({
      status: 'cancelled',
      rejection_reason: reason,
      meta: JSON.stringify(nextMeta),
      updated_by: userId,
      updated_at: db.fn.now(),
    });

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'corporate_cards',
    action: 'update',
    status: 'success',
    referenceId: row.id,
    referenceType: 'corporate_card_application',
    meta: { stage: 'application_cancelled', reason },
    ipAddress: context?.ipAddress || null,
    userAgent: context?.userAgent || null,
  });

  const data = await getApplicationById({ userId, applicationId: row.id });
  return {
    ...data,
    message: 'Application cancelled successfully',
  };
}

module.exports = {
  getFilters,
  listCards,
  getCardById,
  compareCards,
  applyForCard,
  listApplications,
  getApplicationById,
  cancelApplication,
};
