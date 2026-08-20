const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');
const { createAuditLog } = require('../../../shared/utils/auditLogger');

function normalizeEmail(email) {
  if (!email) return null;
  return String(email).trim().toLowerCase();
}

function normalizePhone(phone) {
  if (!phone) return null;
  const digits = String(phone).replace(/\D/g, '');
  return digits || null;
}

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

function formatInvestorRow(row) {
  return {
    id: row.id,
    corporateId: row.corporate_id,
    investorId: row.investor_id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    pan: row.mapping_pan || row.investor_pan || row.pan || null,
    category: row.category || null,
    isin: row.isin || null,
    instrumentType: row.instrument_type || null,
    instrumentClass: row.instrument_class || null,
    sharesHeld: row.shares_held != null ? Number(row.shares_held) : null,
    investmentAmount: row.investment_amount != null ? Number(row.investment_amount) : null,
    faceValuePerShare: row.face_value_per_share != null ? Number(row.face_value_per_share) : null,
    totalPaidUpValue: row.total_paid_up_value != null ? Number(row.total_paid_up_value) : null,
    currentValuePerShare: row.current_value_per_share != null ? Number(row.current_value_per_share) : null,
    totalCurrentMarketValue:
      row.total_current_market_value != null ? Number(row.total_current_market_value) : null,
    source: row.source,
    status: row.status,
    platformInvestor: row.investor_id
      ? {
          pan: row.investor_pan || row.mapping_pan || row.pan || null,
          kycStatus: row.kyc_status || null,
          userStatus: row.user_status || null,
        }
      : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function findPlatformInvestorByContact({ email, phone }) {
  let query = db('investors as i')
    .join('users as u', 'u.id', 'i.user_id')
    .whereNull('i.deleted_at')
    .whereNull('u.deleted_at')
    .where('u.role', 'investor');

  if (email) {
    query = query.andWhere('u.email', email);
  } else if (phone) {
    query = query.andWhere('u.phone', phone);
  } else {
    return null;
  }

  return query
    .select(
      'i.id',
      'i.pan',
      'i.kyc_status',
      'i.status as investor_status',
      'u.name',
      'u.email',
      'u.phone',
      'u.status as user_status'
    )
    .first();
}

async function listInvestors({ userId, query }) {
  const corporate = await loadCorporateByUserId(userId);
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 10), 1);
  const search = String(query.search || '').trim().toLowerCase();
  const status = String(query.status || '').trim();
  const offset = (page - 1) * limit;

  let baseQuery = db('corporate_investors as ci')
    .leftJoin('investors as i', 'i.id', 'ci.investor_id')
    .leftJoin('users as u', 'u.id', 'i.user_id')
    .where('ci.corporate_id', corporate.id)
    .whereNull('ci.deleted_at');

  if (status) {
    baseQuery = baseQuery.andWhere('ci.status', status);
  }

  if (search) {
    baseQuery = baseQuery.andWhere(function searchFilter() {
      this.whereRaw('LOWER(ci.full_name) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(ci.email) like ?', [`%${search}%`])
        .orWhere('ci.phone', 'like', `%${search}%`)
        .orWhereRaw('LOWER(i.pan) like ?', [`%${search}%`]);
    });
  }

  const totalResult = await baseQuery.clone().count('ci.id as count').first();
  const rows = await baseQuery
    .clone()
    .select(
      'ci.*',
      'ci.pan as mapping_pan',
      'i.pan as investor_pan',
      'i.kyc_status',
      'u.status as user_status'
    )
    .orderBy('ci.id', 'desc')
    .limit(limit)
    .offset(offset);

  return {
    items: rows.map(formatInvestorRow),
    pagination: {
      page,
      limit,
      total: Number(totalResult.count || 0),
    },
  };
}

async function getInvestor({ userId, investorRecordId }) {
  const corporate = await loadCorporateByUserId(userId);

  const row = await db('corporate_investors as ci')
    .leftJoin('investors as i', 'i.id', 'ci.investor_id')
    .leftJoin('users as u', 'u.id', 'i.user_id')
    .where('ci.id', investorRecordId)
    .where('ci.corporate_id', corporate.id)
    .whereNull('ci.deleted_at')
    .select(
      'ci.*',
      'ci.pan as mapping_pan',
      'i.pan as investor_pan',
      'i.kyc_status',
      'i.dob',
      'i.risk_profile',
      'u.status as user_status',
      'u.name as platform_name'
    )
    .first();

  if (!row) {
    throw new AppError('Investor not found', 404);
  }

  return formatInvestorRow(row);
}

async function addInvestor({ userId, payload, context }) {
  const corporate = await loadCorporateByUserId(userId);

  const fullName = String(payload.fullName || '').trim();
  const email = normalizeEmail(payload.email);
  const phone = normalizePhone(payload.phone);

  if (!fullName) {
    throw new AppError('fullName is required', 400);
  }

  if (!email && !phone) {
    throw new AppError('email or phone is required', 400);
  }

  const duplicateQuery = db('corporate_investors')
    .where({ corporate_id: corporate.id })
    .whereNull('deleted_at');

  if (email) {
    duplicateQuery.andWhere('email', email);
  } else {
    duplicateQuery.andWhere('phone', phone);
  }

  const duplicate = await duplicateQuery.first();

  if (duplicate) {
    throw new AppError('Investor already exists for this corporate', 409);
  }

  const platformInvestor = await findPlatformInvestorByContact({ email, phone });

  const [record] = await db('corporate_investors')
    .insert({
      corporate_id: corporate.id,
      investor_id: platformInvestor ? platformInvestor.id : null,
      full_name: platformInvestor?.name || fullName,
      email: platformInvestor?.email || email,
      phone: platformInvestor?.phone || phone,
      shares_held: payload.sharesHeld ?? null,
      investment_amount: payload.investmentAmount ?? null,
      source: payload.source || (platformInvestor ? 'platform' : 'manual'),
      status: payload.status || 'active',
      created_by: userId,
      updated_by: userId,
    })
    .returning('*');

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'investors',
    action: 'create',
    status: 'success',
    referenceId: record.id,
    referenceType: 'corporate_investor',
    meta: { source: record.source },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return getInvestor({ userId, investorRecordId: record.id });
}

async function updateInvestor({ userId, investorRecordId, payload, context }) {
  const corporate = await loadCorporateByUserId(userId);

  const existing = await db('corporate_investors')
    .where({ id: investorRecordId, corporate_id: corporate.id })
    .whereNull('deleted_at')
    .first();

  if (!existing) {
    throw new AppError('Investor not found', 404);
  }

  const [updated] = await db('corporate_investors')
    .where({ id: existing.id })
    .update({
      full_name: payload.fullName ? String(payload.fullName).trim() : existing.full_name,
      email: payload.email !== undefined ? normalizeEmail(payload.email) : existing.email,
      phone: payload.phone !== undefined ? normalizePhone(payload.phone) : existing.phone,
      shares_held: payload.sharesHeld !== undefined ? payload.sharesHeld : existing.shares_held,
      investment_amount:
        payload.investmentAmount !== undefined
          ? payload.investmentAmount
          : existing.investment_amount,
      status: payload.status || existing.status,
      updated_by: userId,
      updated_at: db.fn.now(),
    })
    .returning('*');

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'investors',
    action: 'update',
    status: 'success',
    referenceId: updated.id,
    referenceType: 'corporate_investor',
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return getInvestor({ userId, investorRecordId: updated.id });
}

async function deleteInvestor({ userId, investorRecordId, context }) {
  const corporate = await loadCorporateByUserId(userId);

  const existing = await db('corporate_investors')
    .where({ id: investorRecordId, corporate_id: corporate.id })
    .whereNull('deleted_at')
    .first();

  if (!existing) {
    throw new AppError('Investor not found', 404);
  }

  await db('corporate_investors')
    .where({ id: existing.id })
    .update({
      deleted_at: db.fn.now(),
      updated_by: userId,
      updated_at: db.fn.now(),
    });

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'investors',
    action: 'delete',
    status: 'success',
    referenceId: existing.id,
    referenceType: 'corporate_investor',
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return { deleted: true };
}

async function importInvestors({ userId, payload, context }) {
  const investors = payload.investors;

  if (!Array.isArray(investors) || investors.length === 0) {
    throw new AppError('investors array is required', 400);
  }

  const results = {
    imported: 0,
    skipped: 0,
    errors: [],
    items: [],
  };

  for (let index = 0; index < investors.length; index += 1) {
    const row = investors[index];

    try {
      const item = await addInvestor({
        userId,
        payload: {
          fullName: row.fullName || row.name,
          email: row.email,
          phone: row.phone,
          sharesHeld: row.sharesHeld,
          investmentAmount: row.investmentAmount,
          status: row.status || 'active',
          source: 'import',
        },
        context,
      });

      results.imported += 1;
      results.items.push(item);
    } catch (error) {
      if (error.statusCode === 409) {
        results.skipped += 1;
        results.errors.push({
          row: index + 1,
          message: error.message,
        });
      } else {
        results.errors.push({
          row: index + 1,
          message: error.message,
        });
      }
    }
  }

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'investors',
    action: 'create',
    status: 'success',
    referenceType: 'corporate_investor_import',
    meta: {
      imported: results.imported,
      skipped: results.skipped,
      errorCount: results.errors.length,
    },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return results;
}

module.exports = {
  listInvestors,
  getInvestor,
  addInvestor,
  updateInvestor,
  deleteInvestor,
  importInvestors,
};
