const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');
const { createAuditLog } = require('../../../shared/utils/auditLogger');
const {
  formatCorporateLoanCard,
  formatCorporateLoanDetail,
  mapApplicationStatusForCorporate,
  buildApplicationProgress,
  formatIndianCurrency,
  formatFundingText,
  calculateEmi,
} = require('../../../shared/utils/loanFormatter');
const { resolvePublicUploadUrl } = require('../../../shared/middlewares/upload.middleware');

const FUNDING_PRESETS = [
  { label: 'Up to ₹5 Lakhs', value: 500000 },
  { label: 'Up to ₹10 Lakhs', value: 1000000 },
  { label: 'Up to ₹25 Lakhs', value: 2500000 },
  { label: 'Up to ₹50 Lakhs', value: 5000000 },
];

const TENURE_OPTIONS = [12, 18, 24, 36, 48, 60];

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

  if (!user) {
    throw new AppError('User not found', 404);
  }

  return user;
}

function buildFilters(query) {
  return {
    maxFunding: query.maxFunding ? Number(query.maxFunding) : null,
    tenure: query.tenure ? Number(query.tenure) : null,
    category: String(query.category || '').trim() || null,
    type: String(query.type || query.loanType || '').trim() || null,
    search: String(query.search || '').trim().toLowerCase() || null,
    sort: String(query.sort || 'recommended').trim(),
  };
}

function applyLoanFilters(baseQuery, filters) {
  let query = baseQuery;

  if (filters.category) {
    query = query.andWhere('category', filters.category);
  }

  if (filters.type) {
    query = query.andWhere('loan_type', filters.type);
  }

  if (filters.maxFunding) {
    query = query.andWhere('max_funding', '>=', filters.maxFunding);
  }

  if (filters.tenure) {
    query = query.andWhere('tenure_months', filters.tenure);
  }

  if (filters.search) {
    query = query.andWhere(function searchFilter() {
      this.whereRaw('LOWER(company_name) like ?', [`%${filters.search}%`])
        .orWhereRaw('LOWER(title) like ?', [`%${filters.search}%`]);
    });
  }

  return query;
}

function sortLoanCards(cards, sort) {
  const items = [...cards];

  switch (sort) {
    case 'amount':
      return items.sort((a, b) => b.maxFunding - a.maxFunding);
    case 'newest':
      return items.sort((a, b) => b.id - a.id);
    case 'oldest':
      return items.sort((a, b) => a.id - b.id);
    case 'approval':
      return items.sort((a, b) => (b.approval || 0) - (a.approval || 0));
    case 'recommended':
    default:
      return items.sort((a, b) => {
        const badgeScore = (b.badge ? 1 : 0) - (a.badge ? 1 : 0);
        if (badgeScore !== 0) return badgeScore;
        return (b.approval || 0) - (a.approval || 0);
      });
  }
}

async function getFilters() {
  const categories = await db('loans')
    .whereNull('deleted_at')
    .where('status', 'active')
    .distinct('category')
    .orderBy('category', 'asc');

  const types = await db('loans')
    .whereNull('deleted_at')
    .where('status', 'active')
    .distinct('loan_type')
    .orderBy('loan_type', 'asc');

  return {
    fundingPresets: FUNDING_PRESETS,
    tenureOptions: TENURE_OPTIONS.map((months) => ({
      label: `${months} Months`,
      value: months,
    })),
    categories: categories.map((row) => row.category).filter(Boolean),
    types: types.map((row) => row.loan_type).filter(Boolean),
    sortOptions: ['recommended', 'approval', 'amount', 'newest', 'oldest'],
  };
}

async function listLoans({ query }) {
  const filters = buildFilters(query);
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 20), 1);
  const offset = (page - 1) * limit;

  let baseQuery = db('loans').whereNull('deleted_at').where('status', 'active');
  baseQuery = applyLoanFilters(baseQuery, filters);

  const totalResult = await baseQuery.clone().count('* as count').first();
  const rows = await baseQuery
    .clone()
    .orderBy('display_order', 'asc')
    .orderBy('id', 'asc')
    .limit(limit)
    .offset(offset);

  const cards = sortLoanCards(
    rows.map((row) => formatCorporateLoanCard(row, filters)),
    filters.sort
  );

  const grouped = cards.reduce((acc, item) => {
    const key = item.category || 'Other';
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});

  return {
    filters: {
      maxFunding: filters.maxFunding,
      tenure: filters.tenure,
      category: filters.category,
      type: filters.type,
      sort: filters.sort,
    },
    items: cards,
    grouped,
    pagination: {
      page,
      limit,
      total: Number(totalResult.count || 0),
    },
  };
}

async function getLoanById({ loanId, query }) {
  const filters = buildFilters(query);

  const row = await db('loans')
    .where({ id: loanId })
    .whereNull('deleted_at')
    .where('status', 'active')
    .first();

  if (!row) {
    throw new AppError('Loan product not found', 404);
  }

  return formatCorporateLoanDetail(row, filters);
}

async function generateReferenceCode() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const year = now.getFullYear();
  const prefix = `${month}-${year}`;

  const latest = await db('loan_applications')
    .whereRaw('reference_code like ?', [`${prefix}-%`])
    .orderBy('id', 'desc')
    .first();

  let sequence = 1;
  if (latest?.reference_code) {
    const parts = latest.reference_code.split('-');
    sequence = Number(parts[parts.length - 1] || 0) + 1;
  }

  return `${prefix}-${String(sequence).padStart(4, '0')}`;
}

async function applyForLoan({ userId, loanId, payload, context }) {
  const corporate = await loadCorporateByUserId(userId);
  const user = await loadUserById(userId);

  const loan = await db('loans')
    .where({ id: loanId })
    .whereNull('deleted_at')
    .where('status', 'active')
    .first();

  if (!loan) {
    throw new AppError('Loan product not found', 404);
  }

  const requestedAmount = Number(payload.requestedAmount ?? payload.amount);
  const requestedTenure = Number(payload.requestedTenure ?? payload.tenure ?? loan.tenure_months);

  if (!requestedAmount || requestedAmount <= 0) {
    throw new AppError('requestedAmount is required', 400);
  }

  if (payload.authorizeProfileShare !== true && payload.authorizedProfileShare !== true) {
    throw new AppError('authorizeProfileShare must be true to submit application', 400);
  }

  const maxFunding = Number(loan.max_funding || loan.principal_amount || 0);
  if (maxFunding && requestedAmount > maxFunding) {
    throw new AppError(`Requested amount cannot exceed ${formatFundingText(maxFunding, loan.funding_text)}`, 400);
  }

  const interestRate = loan.interest_rate != null ? Number(loan.interest_rate) : null;
  const emiAmount = calculateEmi(requestedAmount, interestRate, requestedTenure);

  const referenceCode = await generateReferenceCode();

  const [application] = await db('loan_applications')
    .insert({
      user_id: userId,
      corporate_id: corporate.id,
      loan_id: loan.id,
      requested_amount: requestedAmount,
      requested_tenure: requestedTenure,
      interest_rate: interestRate,
      tenure_months: requestedTenure,
      emi_amount: emiAmount,
      status: 'applied',
      reference_code: referenceCode,
      authorized_profile_share: true,
      meta: JSON.stringify({
        companyName: corporate.company_name,
        ownerName: user.name,
        email: user.email,
        phone: user.phone,
      }),
      created_by: userId,
      updated_by: userId,
      created_at: db.fn.now(),
      updated_at: db.fn.now(),
    })
    .returning('*');

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'loans',
    action: 'create',
    status: 'success',
    referenceId: application.id,
    referenceType: 'loan_application',
    meta: { loanId: loan.id, referenceCode },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return formatApplicationDetail(application, loan, user, corporate);
}

function formatApplicationSummary(row, loan) {
  return {
    id: row.id,
    referenceCode: row.reference_code,
    loanId: row.loan_id,
    company: loan?.company_name || loan?.title || 'Lender',
    logoUrl: resolvePublicUploadUrl(loan?.logo_url) || loan?.logo_url || null,
    requestedAmount: Number(row.requested_amount),
    fundingText: formatFundingText(row.requested_amount),
    requestedTenure: row.requested_tenure,
    processing: loan?.processing_time || null,
    status: mapApplicationStatusForCorporate(row.status),
    rawStatus: row.status,
    appliedAt: row.created_at,
    roi: loan?.interest_rate != null ? `${Number(loan.interest_rate)}%` : null,
    emi: row.emi_amount != null ? formatIndianCurrency(row.emi_amount) : null,
  };
}

function formatApplicationDetail(application, loan, user, corporate) {
  const summary = formatApplicationSummary(application, loan);

  return {
    ...summary,
    applicationDate: application.created_at,
    processingTime: loan?.processing_time || null,
    review: {
      companyName: corporate.company_name,
      ownerName: user.name,
      email: user.email,
      phone: user.phone,
      requestedAmount: Number(application.requested_amount),
      requestedTenure: application.requested_tenure,
      roi: summary.roi,
      emi: summary.emi,
      authorizedProfileShare: application.authorized_profile_share,
    },
    progressTracker: buildApplicationProgress(application.status),
    message:
      application.status === 'approved'
        ? 'Application Approved'
        : application.status === 'rejected'
          ? 'Application not approved'
          : application.status === 'cancelled'
            ? 'Application cancelled'
            : application.status === 'disbursed'
              ? 'Service fulfilled successfully'
              : 'Application Submitted Successfully',
  };
}

async function listApplications({ userId, query }) {
  const corporate = await loadCorporateByUserId(userId);
  const statusFilter = String(query.status || 'all').trim().toLowerCase();
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 10), 1);
  const offset = (page - 1) * limit;

  let baseQuery = db('loan_applications as la')
    .leftJoin('loans as l', 'l.id', 'la.loan_id')
    .where('la.corporate_id', corporate.id)
    .whereNull('la.deleted_at');

  if (statusFilter && statusFilter !== 'all') {
    const statusMap = {
      pending: 'applied',
      in_review: 'under_review',
      approved: 'approved',
      rejected: 'rejected',
      fulfilled: 'disbursed',
      active: 'active',
      completed: 'closed',
      cancelled: 'cancelled',
    };
    const dbStatus = statusMap[statusFilter] || statusFilter;
    baseQuery = baseQuery.andWhere('la.status', dbStatus);
  }

  const totalResult = await baseQuery.clone().count('la.id as count').first();
  const rows = await baseQuery
    .clone()
    .select('la.*', 'l.company_name', 'l.title', 'l.logo_url', 'l.processing_time', 'l.interest_rate')
    .orderBy('la.id', 'desc')
    .limit(limit)
    .offset(offset);

  const statusCountsRows = await db('loan_applications')
    .where({ corporate_id: corporate.id })
    .whereNull('deleted_at')
    .groupBy('status')
    .select('status')
    .count('* as count');

  const statusCounts = {
    all: statusCountsRows.reduce((sum, row) => sum + Number(row.count || 0), 0),
    pending: 0,
    in_review: 0,
    approved: 0,
    rejected: 0,
    fulfilled: 0,
    cancelled: 0,
  };

  statusCountsRows.forEach((row) => {
    const key = mapApplicationStatusForCorporate(row.status);
    if (statusCounts[key] != null) {
      statusCounts[key] += Number(row.count || 0);
    }
  });

  return {
    statusCounts,
    items: rows.map((row) =>
      formatApplicationSummary(row, {
        company_name: row.company_name,
        title: row.title,
        logo_url: row.logo_url,
        processing_time: row.processing_time,
        interest_rate: row.interest_rate,
      })
    ),
    pagination: {
      page,
      limit,
      total: Number(totalResult.count || 0),
    },
  };
}

async function getApplicationById({ userId, applicationId }) {
  const corporate = await loadCorporateByUserId(userId);
  const user = await loadUserById(userId);

  const row = await db('loan_applications as la')
    .leftJoin('loans as l', 'l.id', 'la.loan_id')
    .where('la.id', applicationId)
    .where('la.corporate_id', corporate.id)
    .whereNull('la.deleted_at')
    .select(
      'la.id',
      'la.loan_id',
      'la.requested_amount',
      'la.requested_tenure',
      'la.emi_amount',
      'la.status',
      'la.reference_code',
      'la.authorized_profile_share',
      'la.created_at',
      'l.company_name',
      'l.title',
      'l.logo_url',
      'l.processing_time',
      'l.interest_rate'
    )
    .first();

  if (!row) {
    throw new AppError('Loan application not found', 404);
  }

  const loan = {
    id: row.loan_id,
    company_name: row.company_name,
    title: row.title,
    logo_url: row.logo_url,
    processing_time: row.processing_time,
    interest_rate: row.interest_rate,
  };

  const application = {
    id: row.id,
    loan_id: row.loan_id,
    requested_amount: row.requested_amount,
    requested_tenure: row.requested_tenure,
    emi_amount: row.emi_amount,
    status: row.status,
    reference_code: row.reference_code,
    authorized_profile_share: row.authorized_profile_share,
    created_at: row.created_at,
  };

  return formatApplicationDetail(application, loan, user, corporate);
}

const CANCELLABLE_STATUSES = new Set(['applied', 'under_review']);

async function cancelApplication({ userId, applicationId, payload = {}, context }) {
  const corporate = await loadCorporateByUserId(userId);
  const user = await loadUserById(userId);
  const id = Number(applicationId);

  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Valid application id is required', 400);
  }

  const row = await db('loan_applications as la')
    .leftJoin('loans as l', 'l.id', 'la.loan_id')
    .where('la.id', id)
    .where('la.corporate_id', corporate.id)
    .whereNull('la.deleted_at')
    .select(
      'la.*',
      'l.company_name',
      'l.title',
      'l.logo_url',
      'l.processing_time',
      'l.interest_rate'
    )
    .first();

  if (!row) {
    throw new AppError('Loan application not found', 404);
  }

  if (row.status === 'cancelled') {
    throw new AppError('Loan application is already cancelled', 400);
  }

  if (!CANCELLABLE_STATUSES.has(row.status)) {
    throw new AppError(
      'Only pending or in-review loan applications can be cancelled',
      400
    );
  }

  const reason = String(payload.reason || payload.cancellationReason || '').trim() || null;
  const previousMeta =
    row.meta && typeof row.meta === 'object'
      ? row.meta
      : (() => {
          try {
            return row.meta ? JSON.parse(row.meta) : {};
          } catch {
            return {};
          }
        })();

  const nextMeta = {
    ...previousMeta,
    cancelledByUserId: userId,
    cancelledAt: new Date().toISOString(),
    cancellationReason: reason,
  };

  await db('loan_applications')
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
    module: 'loans',
    action: 'update',
    status: 'success',
    referenceId: row.id,
    referenceType: 'loan_application',
    meta: { stage: 'application_cancelled', reason },
    ipAddress: context?.ipAddress || null,
    userAgent: context?.userAgent || null,
  });

  const loan = {
    id: row.loan_id,
    company_name: row.company_name,
    title: row.title,
    logo_url: row.logo_url,
    processing_time: row.processing_time,
    interest_rate: row.interest_rate,
  };

  const application = {
    id: row.id,
    loan_id: row.loan_id,
    requested_amount: row.requested_amount,
    requested_tenure: row.requested_tenure,
    emi_amount: row.emi_amount,
    status: 'cancelled',
    reference_code: row.reference_code,
    authorized_profile_share: row.authorized_profile_share,
    created_at: row.created_at,
  };

  return formatApplicationDetail(application, loan, user, corporate);
}

module.exports = {
  getFilters,
  listLoans,
  getLoanById,
  applyForLoan,
  listApplications,
  getApplicationById,
  cancelApplication,
};
