const { AppError, createAuditLog, db } = require('./shared');
const { getCompanyDetails } = require('./companiesService');
const { resolvePublicUploadUrl } = require('../../../shared/middlewares/upload.middleware');

const UNLISTED_SHARE_TYPES = ['unlisted_share'];
const UNLISTED_SHARE_SOURCES = ['corporate', 'external', 'system'];
const UNLISTED_SHARE_STATUSES = ['active', 'inactive', 'blocked'];

function mapPricingTiers(tiers = []) {
  if (!Array.isArray(tiers)) {
    return [];
  }

  return tiers
    .map((tier, index) => ({
      min_qty: Number(tier.minQty ?? tier.min_qty),
      max_qty:
        tier.maxQty !== undefined && tier.maxQty !== null && tier.maxQty !== ''
          ? Number(tier.maxQty ?? tier.max_qty)
          : tier.max_qty !== undefined && tier.max_qty !== null && tier.max_qty !== ''
            ? Number(tier.max_qty)
            : null,
      rate_per_share: Number(tier.ratePerShare ?? tier.rate_per_share),
      is_active: tier.isActive !== false && tier.is_active !== false,
      sort_order: Number(tier.sortOrder ?? tier.sort_order ?? index),
    }))
    .filter(
      (tier) =>
        Number.isFinite(tier.min_qty) &&
        tier.min_qty > 0 &&
        Number.isFinite(tier.rate_per_share) &&
        tier.rate_per_share >= 0
    );
}

async function syncPricingTiers(trx, unlistedShareId, tiers) {
  await trx('unlisted_share_pricing_tiers').where({ unlisted_share_id: unlistedShareId }).del();
  const mapped = mapPricingTiers(tiers);

  if (mapped.length) {
    await trx('unlisted_share_pricing_tiers').insert(
      mapped.map((tier) => ({
        unlisted_share_id: unlistedShareId,
        ...tier,
      }))
    );
  }
}

async function loadPricingTiers(unlistedShareId) {
  return db('unlisted_share_pricing_tiers')
    .where({ unlisted_share_id: unlistedShareId })
    .orderBy('sort_order', 'asc')
    .orderBy('min_qty', 'asc');
}

function flattenShareholdingPatternInput(patterns = []) {
  if (!Array.isArray(patterns)) {
    return [];
  }

  const rows = [];

  patterns.forEach((entry, entryIndex) => {
    if (entry?.items && Array.isArray(entry.items)) {
      const fiscalYear = String(entry.fiscalYear || entry.fiscal_year || '').trim();
      if (!fiscalYear) {
        return;
      }

      entry.items.forEach((item, itemIndex) => {
        const category = String(item.category || '').trim();
        const percentage = Number(item.percentage);
        if (!category || !Number.isFinite(percentage)) {
          return;
        }

        rows.push({
          fiscal_year: fiscalYear,
          category,
          percentage,
          sort_order: Number(item.sortOrder ?? item.sort_order ?? itemIndex),
        });
      });
      return;
    }

    const fiscalYear = String(entry.fiscalYear || entry.fiscal_year || '').trim();
    const category = String(entry.category || '').trim();
    const percentage = Number(entry.percentage);

    if (!fiscalYear || !category || !Number.isFinite(percentage)) {
      return;
    }

    rows.push({
      fiscal_year: fiscalYear,
      category,
      percentage,
      sort_order: Number(entry.sortOrder ?? entry.sort_order ?? entryIndex),
    });
  });

  return rows.filter((row) => row.percentage >= 0 && row.percentage <= 100);
}

async function syncShareholdingPatterns(trx, unlistedShareId, patterns) {
  await trx('unlisted_share_shareholding_patterns')
    .where({ unlisted_share_id: unlistedShareId })
    .del();

  const mapped = flattenShareholdingPatternInput(patterns);

  if (mapped.length) {
    await trx('unlisted_share_shareholding_patterns').insert(
      mapped.map((row) => ({
        unlisted_share_id: unlistedShareId,
        ...row,
      }))
    );
  }
}

async function loadShareholdingPatterns(unlistedShareId) {
  return db('unlisted_share_shareholding_patterns')
    .where({ unlisted_share_id: unlistedShareId })
    .orderBy('fiscal_year', 'desc')
    .orderBy('sort_order', 'asc')
    .orderBy('id', 'asc');
}

function groupShareholdingPatterns(rows = []) {
  const grouped = new Map();

  rows.forEach((row) => {
    const fiscalYear = row.fiscal_year;
    if (!grouped.has(fiscalYear)) {
      grouped.set(fiscalYear, []);
    }

    grouped.get(fiscalYear).push({
      id: row.id,
      category: row.category,
      percentage: Number(row.percentage),
      sortOrder: row.sort_order,
    });
  });

  return [...grouped.entries()].map(([fiscalYear, items]) => ({
    fiscalYear,
    items,
  }));
}

function formatShareholdingPatternBlock(rows = []) {
  const years = groupShareholdingPatterns(rows);

  return {
    title: 'Shareholding Pattern',
    label: 'OWNERSHIP',
    years,
  };
}

function formatUnlistedShareRow(row, pricingTiers = null, shareholdingPatterns = null) {
  const share = {
    id: row.id,
    companyId: row.unlisted_company_id,
    companyName: row.company_name || null,
    sectorName: row.sector_name || null,
    companyLogoUrl: resolvePublicUploadUrl(row.company_logo_url) || row.company_logo_url || null,
    corporateId: row.corporate_id,
    type: row.type,
    source: row.source,
    externalId: row.external_id,
    name: row.name,
    price: Number(row.price || 0),
    availableQty: Number(row.available_qty || 0),
    minPurchaseQty: Number(row.min_purchase_qty || 1),
    settlementDate: row.settlement_date || null,
    displayOrder: row.display_order || 0,
    isPrivate: Boolean(row.is_private),
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };

  if (pricingTiers !== null) {
    share.pricingTiers = pricingTiers.map((tier) => ({
      id: tier.id,
      minQty: Number(tier.min_qty),
      maxQty: tier.max_qty != null ? Number(tier.max_qty) : null,
      ratePerShare: Number(tier.rate_per_share),
      isActive: Boolean(tier.is_active),
      sortOrder: tier.sort_order,
    }));
  }

  if (shareholdingPatterns !== null) {
    share.shareholdingPattern = formatShareholdingPatternBlock(shareholdingPatterns);
  }

  return share;
}

function baseUnlistedShareQuery() {
  return db('unlisted_shares as a')
    .leftJoin('unlisted_companies as c', 'c.id', 'a.unlisted_company_id')
    .leftJoin('sectors as s', 's.id', 'c.sector_id')
    .whereNull('a.deleted_at');
}

async function validateUnlistedSharePayload(payload, { isUpdate = false, existing = null } = {}) {
  const type = payload.type ?? existing?.type;
  const source = payload.source ?? existing?.source;
  const name = payload.name !== undefined ? String(payload.name).trim() : existing?.name;
  const companyId =
    payload.companyId !== undefined
      ? payload.companyId
        ? Number(payload.companyId)
        : null
      : existing?.unlisted_company_id;

  if (!type || !UNLISTED_SHARE_TYPES.includes(type)) {
    throw new AppError('type must be unlisted_share', 400);
  }

  if (!source || !UNLISTED_SHARE_SOURCES.includes(source)) {
    throw new AppError('source must be corporate, external, or system', 400);
  }

  if (!name) {
    throw new AppError('name is required', 400);
  }

  if (type === 'unlisted_share' && !companyId) {
    throw new AppError('companyId is required for unlisted_share', 400);
  }

  if (companyId) {
    await getCompanyDetails(companyId);
  }

  return { type, source, name, companyId };
}

async function listUnlistedShares({ query }) {
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 10), 1);
  const search = String(query.search || query.q || query.name || '').trim().toLowerCase();
  const status = String(query.status || '').trim();
  const type = String(query.type || '').trim();
  const companyId = Number(query.companyId || query.company_id || 0);
  const offset = (page - 1) * limit;

  let baseQuery = baseUnlistedShareQuery();

  if (search) {
    baseQuery = baseQuery.andWhere(function () {
      this.whereRaw('LOWER(a.name) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(c.name) like ?', [`%${search}%`]);
    });
  }

  if (status) {
    if (!UNLISTED_SHARE_STATUSES.includes(status)) {
      throw new AppError('Invalid status filter', 400);
    }
    baseQuery = baseQuery.andWhere('a.status', status);
  }

  if (type) {
    if (!UNLISTED_SHARE_TYPES.includes(type)) {
      throw new AppError('Invalid type filter', 400);
    }
    baseQuery = baseQuery.andWhere('a.type', type);
  }

  if (companyId) {
    baseQuery = baseQuery.andWhere('a.unlisted_company_id', companyId);
  }

  const totalResult = await baseQuery.clone().count('* as count').first();
  const rows = await baseQuery
    .clone()
    .select(
      'a.id',
      'a.unlisted_company_id',
      'c.name as company_name',
      's.name as sector_name',
      'c.logo_url as company_logo_url',
      'a.corporate_id',
      'a.type',
      'a.source',
      'a.external_id',
      'a.name',
      'a.price',
      'a.available_qty',
      'a.min_purchase_qty',
      'a.settlement_date',
      'a.display_order',
      'a.is_private',
      'a.status',
      'a.created_at',
      'a.updated_at'
    )
    .orderBy('a.display_order', 'asc')
    .orderBy('a.id', 'desc')
    .limit(limit)
    .offset(offset);

  return {
    filters: { types: UNLISTED_SHARE_TYPES, statuses: UNLISTED_SHARE_STATUSES },
    search: search || null,
    items: rows.map((row) => formatUnlistedShareRow(row)),
    pagination: {
      page,
      limit,
      total: Number(totalResult.count || 0),
    },
  };
}

async function getUnlistedShareDetails(unlistedShareId) {
  const fullRow = await baseUnlistedShareQuery()
    .where('a.id', unlistedShareId)
    .select(
      'a.id',
      'a.unlisted_company_id',
      'c.name as company_name',
      's.name as sector_name',
      'c.logo_url as company_logo_url',
      'a.corporate_id',
      'a.type',
      'a.source',
      'a.external_id',
      'a.name',
      'a.price',
      'a.available_qty',
      'a.min_purchase_qty',
      'a.settlement_date',
      'a.display_order',
      'a.is_private',
      'a.status',
      'a.created_at',
      'a.updated_at'
    )
    .first();

  if (!fullRow) {
    throw new AppError('Unlisted share not found', 404);
  }

  const pricingTiers = await loadPricingTiers(unlistedShareId);
  const shareholdingPatterns = await loadShareholdingPatterns(unlistedShareId);
  return formatUnlistedShareRow(fullRow, pricingTiers, shareholdingPatterns);
}

async function addUnlistedShare({ payload, actor, context }) {
  const validated = await validateUnlistedSharePayload(payload);

  const created = await db.transaction(async (trx) => {
    const [inserted] = await trx('unlisted_shares')
      .insert({
        unlisted_company_id: validated.companyId,
        corporate_id: payload.corporateId ? Number(payload.corporateId) : null,
        type: validated.type,
        source: validated.source,
        external_id: payload.externalId ? String(payload.externalId).trim() : null,
        name: validated.name,
        price: Number(payload.price || 0),
        available_qty: Number(payload.availableQty ?? payload.available_qty ?? 0),
        min_purchase_qty: Number(payload.minPurchaseQty ?? payload.min_purchase_qty ?? 1),
        settlement_date: payload.settlementDate || payload.settlement_date || null,
        display_order: Number(payload.displayOrder || 0),
        is_private: Boolean(payload.isPrivate),
        status: UNLISTED_SHARE_STATUSES.includes(payload.status) ? payload.status : 'active',
        created_by: actor.id,
        updated_by: actor.id,
      })
      .returning(['id']);

    if (payload.pricingTiers !== undefined) {
      await syncPricingTiers(trx, inserted.id, payload.pricingTiers);
    }

    if (payload.shareholdingPattern !== undefined) {
      await syncShareholdingPatterns(trx, inserted.id, payload.shareholdingPattern);
    }

    return inserted;
  });

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'admin',
    action: 'create',
    status: 'success',
    referenceId: created.id,
    referenceType: 'unlisted_share',
    newData: { name: validated.name, type: validated.type },
    meta: { stage: 'unlisted_share_create' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return getUnlistedShareDetails(created.id);
}

async function updateUnlistedShare({ unlistedShareId, payload, actor, context }) {
  const existing = await db('unlisted_shares')
    .where({ id: unlistedShareId })
    .whereNull('deleted_at')
    .first();

  if (!existing) {
    throw new AppError('Unlisted share not found', 404);
  }

  await validateUnlistedSharePayload(payload, { isUpdate: true, existing });

  const updates = {
    updated_by: actor.id,
    updated_at: db.fn.now(),
  };

  if (payload.companyId !== undefined) {
    updates.unlisted_company_id = payload.companyId ? Number(payload.companyId) : null;
  }
  if (payload.corporateId !== undefined) {
    updates.corporate_id = payload.corporateId ? Number(payload.corporateId) : null;
  }
  if (payload.type !== undefined) updates.type = payload.type;
  if (payload.source !== undefined) updates.source = payload.source;
  if (payload.externalId !== undefined) {
    updates.external_id = payload.externalId ? String(payload.externalId).trim() : null;
  }
  if (payload.name !== undefined) updates.name = String(payload.name).trim();
  if (payload.price !== undefined) updates.price = Number(payload.price);
  if (payload.availableQty !== undefined) {
    updates.available_qty = Number(payload.availableQty);
  }
  if (payload.minPurchaseQty !== undefined) {
    updates.min_purchase_qty = Number(payload.minPurchaseQty);
  }
  if (payload.settlementDate !== undefined) {
    updates.settlement_date = payload.settlementDate || null;
  }
  if (payload.displayOrder !== undefined) {
    updates.display_order = Number(payload.displayOrder || 0);
  }
  if (payload.isPrivate !== undefined) updates.is_private = Boolean(payload.isPrivate);
  if (payload.status !== undefined) {
    if (!UNLISTED_SHARE_STATUSES.includes(payload.status)) {
      throw new AppError('Invalid status', 400);
    }
    updates.status = payload.status;
  }

  await db.transaction(async (trx) => {
    await trx('unlisted_shares').where({ id: unlistedShareId }).update(updates);

    if (payload.pricingTiers !== undefined) {
      await syncPricingTiers(trx, unlistedShareId, payload.pricingTiers);
    }

    if (payload.shareholdingPattern !== undefined) {
      await syncShareholdingPatterns(trx, unlistedShareId, payload.shareholdingPattern);
    }
  });

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'admin',
    action: 'update',
    status: 'success',
    referenceId: unlistedShareId,
    referenceType: 'unlisted_share',
    newData: updates,
    meta: { stage: 'unlisted_share_update' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return getUnlistedShareDetails(unlistedShareId);
}

async function deleteUnlistedShare({ unlistedShareId, actor, context }) {
  const existing = await db('unlisted_shares')
    .where({ id: unlistedShareId })
    .whereNull('deleted_at')
    .first();

  if (!existing) {
    throw new AppError('Unlisted share not found', 404);
  }

  await db('unlisted_shares').where({ id: unlistedShareId }).update({
    deleted_at: db.fn.now(),
    status: 'inactive',
    updated_by: actor.id,
    updated_at: db.fn.now(),
  });

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'admin',
    action: 'delete',
    status: 'success',
    referenceId: unlistedShareId,
    referenceType: 'unlisted_share',
    meta: { stage: 'unlisted_share_delete' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });
}

module.exports = {
  UNLISTED_SHARE_TYPES,
  addUnlistedShare,
  deleteUnlistedShare,
  getUnlistedShareDetails,
  listUnlistedShares,
  loadPricingTiers,
  loadShareholdingPatterns,
  formatShareholdingPatternBlock,
  updateUnlistedShare,
};
