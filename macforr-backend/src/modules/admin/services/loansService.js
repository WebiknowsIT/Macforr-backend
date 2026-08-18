const { AppError, createAuditLog, db } = require('./shared');
const {
  parseJsonArray,
  parseJsonObject,
  calculateEmi,
} = require('../../../shared/utils/loanFormatter');
const { deleteLocalLoanLogo, toStoredUploadPath, resolvePublicUploadUrl } = require('../../../shared/middlewares/upload.middleware');

function formatAdminLoan(row, applicationStats = {}) {
  return {
    id: row.id,
    title: row.title,
    companyName: row.company_name,
    category: row.category,
    loanType: row.loan_type,
    maxFunding: row.max_funding != null ? Number(row.max_funding) : null,
    fundingText: row.funding_text,
    interestRate: row.interest_rate != null ? Number(row.interest_rate) : null,
    tenureMonths: row.tenure_months,
    emiAmount: row.emi_amount != null ? Number(row.emi_amount) : null,
    processingTime: row.processing_time,
    tags: parseJsonArray(row.tags),
    flexibility: row.flexibility,
    approvalScore: row.approval_score,
    badge: row.badge,
    logoUrl: resolvePublicUploadUrl(row.logo_url),
    description: row.description,
    minCibil: row.min_cibil,
    charges: parseJsonObject(row.charges),
    documentsRequired: parseJsonArray(row.documents_required),
    loanProcess: parseJsonArray(row.loan_process),
    industries: parseJsonArray(row.industries),
    displayOrder: row.display_order,
    isFeatured: row.is_featured,
    status: row.status,
    applications: Number(applicationStats.total || 0),
    approvedCount: Number(applicationStats.approved || 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function getApplicationStatsByLoanIds(loanIds) {
  if (!loanIds.length) return {};

  const rows = await db('loan_applications')
    .whereIn('loan_id', loanIds)
    .whereNull('deleted_at')
    .groupBy('loan_id')
    .select('loan_id')
    .select(db.raw('COUNT(*) as total'))
    .select(
      db.raw("SUM(CASE WHEN status IN ('approved', 'disbursed', 'active') THEN 1 ELSE 0 END) as approved")
    );

  return rows.reduce((acc, row) => {
    acc[row.loan_id] = {
      total: Number(row.total || 0),
      approved: Number(row.approved || 0),
    };
    return acc;
  }, {});
}

async function listLoans({ query }) {
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 10), 1);
  const search = String(query.search || '').trim().toLowerCase();
  const status = String(query.status || '').trim();
  const category = String(query.category || '').trim();
  const offset = (page - 1) * limit;

  let baseQuery = db('loans').whereNull('deleted_at');

  if (search) {
    baseQuery = baseQuery.andWhere(function searchFilter() {
      this.whereRaw('LOWER(title) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(company_name) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(category) like ?', [`%${search}%`]);
    });
  }

  if (status) {
    baseQuery = baseQuery.andWhere('status', status);
  }

  if (category) {
    baseQuery = baseQuery.andWhere('category', category);
  }

  const totalResult = await baseQuery.clone().count('* as count').first();
  const rows = await baseQuery
    .clone()
    .orderBy('display_order', 'asc')
    .orderBy('id', 'desc')
    .limit(limit)
    .offset(offset);

  const statsMap = await getApplicationStatsByLoanIds(rows.map((row) => row.id));

  return {
    items: rows.map((row) => formatAdminLoan(row, statsMap[row.id])),
    pagination: {
      page,
      limit,
      total: Number(totalResult.count || 0),
    },
  };
}

async function getLoanById(loanId) {
  const row = await db('loans').where({ id: loanId }).whereNull('deleted_at').first();

  if (!row) {
    throw new AppError('Loan product not found', 404);
  }

  const statsMap = await getApplicationStatsByLoanIds([row.id]);
  return formatAdminLoan(row, statsMap[row.id]);
}

function normalizeLoanPayload(payload, existing = null) {
  const maxFunding = payload.maxFunding ?? payload.max_funding ?? existing?.max_funding;
  const interestRate = payload.interestRate ?? payload.interest_rate ?? existing?.interest_rate;
  const tenureMonths = payload.tenureMonths ?? payload.tenure_months ?? existing?.tenure_months;

  let emiAmount = payload.emiAmount ?? payload.emi_amount ?? existing?.emi_amount;
  if (emiAmount == null && maxFunding && interestRate && tenureMonths) {
    emiAmount = calculateEmi(maxFunding, interestRate, tenureMonths);
  }

  let logoUrl = existing?.logo_url ?? null;
  if (payload.logoUrl !== undefined || payload.logo_url !== undefined) {
    const raw = payload.logoUrl !== undefined ? payload.logoUrl : payload.logo_url;
    logoUrl = raw ? toStoredUploadPath(String(raw).trim()) : null;
  }

  return {
    title: payload.title ?? existing?.title ?? null,
    company_name: payload.companyName ?? payload.company_name ?? existing?.company_name ?? null,
    category: payload.category ?? existing?.category ?? null,
    loan_type: payload.loanType ?? payload.loan_type ?? existing?.loan_type ?? null,
    max_funding: maxFunding ?? null,
    principal_amount: maxFunding ?? existing?.principal_amount ?? null,
    funding_text: payload.fundingText ?? payload.funding_text ?? existing?.funding_text ?? null,
    interest_rate: interestRate ?? null,
    tenure_months: tenureMonths ?? null,
    emi_amount: emiAmount ?? null,
    processing_time:
      payload.processingTime ?? payload.processing_time ?? existing?.processing_time ?? null,
    tags: JSON.stringify(payload.tags ?? parseJsonArray(existing?.tags)),
    flexibility: payload.flexibility ?? existing?.flexibility ?? null,
    approval_score:
      payload.approvalScore ?? payload.approval_score ?? existing?.approval_score ?? null,
    badge: payload.badge ?? existing?.badge ?? null,
    logo_url: logoUrl,
    description: payload.description ?? existing?.description ?? null,
    min_cibil: payload.minCibil ?? payload.min_cibil ?? existing?.min_cibil ?? null,
    charges: JSON.stringify(payload.charges ?? parseJsonObject(existing?.charges)),
    documents_required: JSON.stringify(
      payload.documentsRequired ??
        payload.documents_required ??
        parseJsonArray(existing?.documents_required)
    ),
    loan_process: JSON.stringify(
      payload.loanProcess ?? payload.loan_process ?? parseJsonArray(existing?.loan_process)
    ),
    industries: JSON.stringify(payload.industries ?? parseJsonArray(existing?.industries)),
    display_order: payload.displayOrder ?? payload.display_order ?? existing?.display_order ?? 0,
    is_featured: payload.isFeatured ?? payload.is_featured ?? existing?.is_featured ?? false,
    status: payload.status ?? existing?.status ?? 'active',
    remarks: payload.remarks ?? existing?.remarks ?? null,
  };
}

async function addLoan({ payload, actor, context }) {
  if (!payload.title || !payload.companyName) {
    throw new AppError('title and companyName are required', 400);
  }

  const data = normalizeLoanPayload(payload);

  const [row] = await db('loans')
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
    module: 'loans',
    action: 'create',
    status: 'success',
    referenceId: row.id,
    referenceType: 'loan',
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return formatAdminLoan(row, { total: 0, approved: 0 });
}

async function updateLoan({ loanId, payload, actor, context }) {
  const existing = await db('loans').where({ id: loanId }).whereNull('deleted_at').first();

  if (!existing) {
    throw new AppError('Loan product not found', 404);
  }

  const data = normalizeLoanPayload(payload, existing);
  const previousLogoUrl = existing.logo_url || null;
  const nextLogoUrl = data.logo_url || null;

  const [row] = await db('loans')
    .where({ id: loanId })
    .update({
      ...data,
      updated_by: actor.id,
      updated_at: db.fn.now(),
    })
    .returning('*');

  if (previousLogoUrl && previousLogoUrl !== nextLogoUrl) {
    deleteLocalLoanLogo(previousLogoUrl);
  }

  const statsMap = await getApplicationStatsByLoanIds([row.id]);

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'loans',
    action: 'update',
    status: 'success',
    referenceId: row.id,
    referenceType: 'loan',
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return formatAdminLoan(row, statsMap[row.id]);
}

async function deleteLoan({ loanId, actor, context }) {
  const existing = await db('loans').where({ id: loanId }).whereNull('deleted_at').first();

  if (!existing) {
    throw new AppError('Loan product not found', 404);
  }

  await db('loans')
    .where({ id: loanId })
    .update({
      deleted_at: db.fn.now(),
      updated_by: actor.id,
      updated_at: db.fn.now(),
    });

  if (existing.logo_url) {
    deleteLocalLoanLogo(existing.logo_url);
  }

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'loans',
    action: 'delete',
    status: 'success',
    referenceId: loanId,
    referenceType: 'loan',
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });
}

function formatAdminApplication(row) {
  return {
    id: row.id,
    loanId: row.loan_id,
    loanTitle: row.loan_title,
    companyName: row.loan_company,
    applicantName: row.applicant_name,
    email: row.email,
    phone: row.phone,
    company: row.company_name,
    requestedAmount: Number(row.requested_amount),
    requestedTenure: row.requested_tenure,
    status: row.status,
    referenceCode: row.reference_code,
    appliedAt: row.created_at,
    note: row.rejection_reason || row.meta?.note || null,
  };
}

async function listLoanApplications({ query }) {
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 10), 1);
  const search = String(query.search || '').trim().toLowerCase();
  const status = String(query.status || '').trim();
  const loanId = query.loanId ? Number(query.loanId) : null;
  const offset = (page - 1) * limit;

  let baseQuery = db('loan_applications as la')
    .leftJoin('users as u', 'u.id', 'la.user_id')
    .leftJoin('corporates as c', 'c.id', 'la.corporate_id')
    .leftJoin('loans as l', 'l.id', 'la.loan_id')
    .whereNull('la.deleted_at');

  if (loanId) {
    baseQuery = baseQuery.andWhere('la.loan_id', loanId);
  }

  if (status) {
    baseQuery = baseQuery.andWhere('la.status', status);
  }

  if (search) {
    baseQuery = baseQuery.andWhere(function searchFilter() {
      this.whereRaw('LOWER(u.name) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(u.email) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(c.company_name) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(la.reference_code) like ?', [`%${search}%`]);
    });
  }

  const totalResult = await baseQuery.clone().count('la.id as count').first();
  const rows = await baseQuery
    .clone()
    .select(
      'la.*',
      'u.name as applicant_name',
      'u.email',
      'u.phone',
      'c.company_name',
      'l.title as loan_title',
      'l.company_name as loan_company'
    )
    .orderBy('la.id', 'desc')
    .limit(limit)
    .offset(offset);

  return {
    items: rows.map(formatAdminApplication),
    pagination: {
      page,
      limit,
      total: Number(totalResult.count || 0),
    },
  };
}

async function getLoanApplicationById(applicationId) {
  const row = await db('loan_applications as la')
    .leftJoin('users as u', 'u.id', 'la.user_id')
    .leftJoin('corporates as c', 'c.id', 'la.corporate_id')
    .leftJoin('loans as l', 'l.id', 'la.loan_id')
    .where('la.id', applicationId)
    .whereNull('la.deleted_at')
    .select(
      'la.*',
      'u.name as applicant_name',
      'u.email',
      'u.phone',
      'c.company_name',
      'l.title as loan_title',
      'l.company_name as loan_company'
    )
    .first();

  if (!row) {
    throw new AppError('Loan application not found', 404);
  }

  return formatAdminApplication(row);
}

async function updateLoanApplicationStatus({ applicationId, payload, actor, context }) {
  const allowed = ['applied', 'under_review', 'approved', 'rejected', 'disbursed', 'active', 'closed'];
  const status = payload.status;

  if (!status || !allowed.includes(status)) {
    throw new AppError(`status must be one of: ${allowed.join(', ')}`, 400);
  }

  const existing = await db('loan_applications')
    .where({ id: applicationId })
    .whereNull('deleted_at')
    .first();

  if (!existing) {
    throw new AppError('Loan application not found', 404);
  }

  const updateData = {
    status,
    updated_by: actor.id,
    updated_at: db.fn.now(),
  };

  if (status === 'approved') {
    updateData.approved_by = actor.id;
    updateData.approved_at = db.fn.now();
    updateData.approved_amount = payload.approvedAmount ?? existing.requested_amount;
    updateData.interest_rate = payload.interestRate ?? existing.interest_rate;
    updateData.tenure_months = payload.tenureMonths ?? existing.requested_tenure;
    updateData.emi_amount = payload.emiAmount ?? existing.emi_amount;
  }

  if (status === 'rejected') {
    updateData.rejection_reason = payload.rejectionReason || payload.note || 'Application rejected';
  }

  if (status === 'disbursed') {
    updateData.disbursed_at = db.fn.now();
  }

  await db('loan_applications').where({ id: applicationId }).update(updateData);

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'loan_applications',
    action: 'update',
    status: 'success',
    referenceId: applicationId,
    referenceType: 'loan_application',
    meta: { status },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return getLoanApplicationById(applicationId);
}

module.exports = {
  listLoans,
  getLoanById,
  addLoan,
  updateLoan,
  deleteLoan,
  listLoanApplications,
  getLoanApplicationById,
  updateLoanApplicationStatus,
};
