const { AppError, createAuditLog, db } = require('./shared');
const { resolveOptionalFk } = require('./lookupMasterService');

async function listCoveragesForCorporateIds(corporateIds) {
  if (!corporateIds.length) {
    return new Map();
  }

  const rows = await db('corporate_coverages as cc')
    .innerJoin('coverages as cov', 'cov.id', 'cc.coverage_id')
    .whereIn('cc.corporate_id', corporateIds)
    .whereNull('cov.deleted_at')
    .select('cc.corporate_id', 'cov.id', 'cov.name')
    .orderBy('cov.name', 'asc');

  const map = new Map();

  for (const row of rows) {
    const current = map.get(row.corporate_id) || [];
    current.push({ id: row.id, name: row.name });
    map.set(row.corporate_id, current);
  }

  return map;
}

async function listCorporateOptions() {
  return db('corporates as c')
    .leftJoin('users as u', 'u.id', 'c.user_id')
    .leftJoin('sub_categories as sc', 'sc.id', 'c.sub_category_id')
    .whereNull('c.deleted_at')
    .whereNull('u.deleted_at')
    .where('c.status', 'active')
    .select(
      'c.id',
      'c.company_name as name',
      'c.logo_url as logoUrl',
      'c.description',
      'c.head_office as headOffice',
      'c.address',
      'sc.name as subCategoryName',
      'u.email',
      'u.phone'
    )
    .orderBy('c.company_name', 'asc');
}

async function listCorporates({ query }) {
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 10), 1);
  const search = String(query.search || '').trim().toLowerCase();
  const offset = (page - 1) * limit;

  let baseQuery = db('corporates as c')
    .leftJoin('users as u', 'u.id', 'c.user_id')
    .leftJoin('industries as ind', 'ind.id', 'c.industry_id')
    .leftJoin('sub_categories as sc', 'sc.id', 'c.sub_category_id')
    .leftJoin('business_types as bt', 'bt.id', 'c.business_type_id')
    .whereNull('c.deleted_at')
    .whereNull('u.deleted_at');

  if (search) {
    baseQuery = baseQuery.andWhere(function () {
      this.whereRaw('LOWER(c.company_name) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(u.name) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(u.email) like ?', [`%${search}%`])
        .orWhere('u.phone', 'like', `%${search}%`)
        .orWhereRaw('LOWER(ind.name) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(sc.name) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(bt.name) like ?', [`%${search}%`]);
    });
  }

  const totalResult = await baseQuery.clone().count('* as count').first();
  const items = await baseQuery
    .clone()
    .select(
      'c.id',
      'c.company_name',
      'c.registration_number',
      'c.company_type',
      'c.kyc_status',
      'c.status',
      'c.step_completed',
      'c.tagline',
      'c.cover_image',
      'c.logo_url',
      'c.established',
      'c.website',
      'c.industry_id',
      'ind.name as industry_name',
      'c.sub_category_id',
      'sc.name as sub_category_name',
      'c.business_type_id',
      'bt.name as business_type_name',
      'u.id as user_id',
      'u.name as contact_name',
      'u.email',
      'u.phone',
      'c.created_at'
    )
    .orderBy('c.id', 'desc')
    .limit(limit)
    .offset(offset);

  const coverageMap = await listCoveragesForCorporateIds(items.map((item) => item.id));

  return {
    items: items.map((item) => ({
      ...item,
      coverages: coverageMap.get(item.id) || [],
    })),
    pagination: {
      page,
      limit,
      total: Number(totalResult.count || 0),
    },
  };
}

async function getCorporateDetails(corporateId) {
  const corporate = await db('corporates as c')
    .leftJoin('users as u', 'u.id', 'c.user_id')
    .leftJoin('industries as ind', 'ind.id', 'c.industry_id')
    .leftJoin('sub_categories as sc', 'sc.id', 'c.sub_category_id')
    .leftJoin('business_types as bt', 'bt.id', 'c.business_type_id')
    .select(
      'c.id',
      'c.company_name',
      'c.registration_number',
      'c.company_type',
      'c.address',
      'c.step_completed',
      'c.kyc_status',
      'c.status as corporate_status',
      'c.tagline',
      'c.cover_image',
      'c.description',
      'c.established',
      'c.website',
      'c.linkedin',
      'c.head_office',
      'c.map_image',
      'c.logo_url',
      'c.industry_id',
      'ind.name as industry_name',
      'c.sub_category_id',
      'sc.name as sub_category_name',
      'c.business_type_id',
      'bt.name as business_type_name',
      'c.created_at',
      'c.updated_at',
      'u.id as user_id',
      'u.name as contact_name',
      'u.email',
      'u.phone',
      'u.role',
      'u.status as user_status'
    )
    .where('c.id', corporateId)
    .whereNull('c.deleted_at')
    .whereNull('u.deleted_at')
    .first();

  if (!corporate) {
    throw new AppError('Corporate not found', 404);
  }

  const coverageMap = await listCoveragesForCorporateIds([corporate.id]);

  return {
    ...corporate,
    coverages: coverageMap.get(corporate.id) || [],
  };
}

async function syncCorporateCoverages(trx, corporateId, coverageIds) {
  await trx('corporate_coverages').where({ corporate_id: corporateId }).del();

  if (!coverageIds.length) {
    return;
  }

  await trx('corporate_coverages').insert(
    coverageIds.map((coverageId) => ({
      corporate_id: corporateId,
      coverage_id: coverageId,
    }))
  );
}

async function resolveCoverageIds(coverageIds) {
  if (coverageIds === undefined) {
    return undefined;
  }

  if (!Array.isArray(coverageIds)) {
    throw new AppError('coverageIds must be an array', 400);
  }

  const uniqueIds = [
    ...new Set(
      coverageIds
        .map((id) => Number(id))
        .filter((id) => Number.isInteger(id) && id > 0)
    ),
  ];

  if (!uniqueIds.length) {
    return [];
  }

  const rows = await db('coverages')
    .whereIn('id', uniqueIds)
    .whereNull('deleted_at')
    .where('status', 'active')
    .select('id');

  if (rows.length !== uniqueIds.length) {
    throw new AppError('One or more coverages are invalid or inactive', 400);
  }

  return uniqueIds;
}

async function updateCorporate({ corporateId, payload, actor, context }) {
  const existing = await getCorporateDetails(corporateId);

  const updates = {
    updated_by: actor.id,
    updated_at: db.fn.now(),
  };

  if (payload.companyName !== undefined) {
    const companyName = String(payload.companyName || '').trim();
    if (!companyName) {
      throw new AppError('companyName cannot be empty', 400);
    }
    updates.company_name = companyName;
  }

  if (payload.registrationNumber !== undefined) {
    updates.registration_number = payload.registrationNumber
      ? String(payload.registrationNumber).trim()
      : null;
  }

  if (payload.companyType !== undefined) {
    updates.company_type = payload.companyType
      ? String(payload.companyType).trim()
      : null;
  }

  if (payload.address !== undefined) {
    updates.address = payload.address ? String(payload.address).trim() : null;
  }

  const nullableStringFields = [
    ['tagline', 'tagline'],
    ['coverImage', 'cover_image'],
    ['description', 'description'],
    ['established', 'established'],
    ['website', 'website'],
    ['linkedin', 'linkedin'],
    ['headOffice', 'head_office'],
    ['mapImage', 'map_image'],
    ['logoUrl', 'logo_url'],
  ];

  for (const [payloadKey, column] of nullableStringFields) {
    if (payload[payloadKey] !== undefined) {
      updates[column] = payload[payloadKey]
        ? String(payload[payloadKey]).trim()
        : null;
    }
  }

  if (payload.status !== undefined) {
    if (!['active', 'inactive', 'blocked', 'pending'].includes(payload.status)) {
      throw new AppError('Invalid corporate status', 400);
    }
    updates.status = payload.status;
  }

  if (payload.industryId !== undefined) {
    updates.industry_id = await resolveOptionalFk(
      'industries',
      payload.industryId,
      'industry'
    );
  }

  if (payload.subCategoryId !== undefined) {
    updates.sub_category_id = await resolveOptionalFk(
      'sub_categories',
      payload.subCategoryId,
      'sub category'
    );
  }

  if (payload.businessTypeId !== undefined) {
    updates.business_type_id = await resolveOptionalFk(
      'business_types',
      payload.businessTypeId,
      'business type'
    );
  }

  const coverageIds = await resolveCoverageIds(payload.coverageIds);

  await db.transaction(async (trx) => {
    await trx('corporates').where({ id: corporateId }).update(updates);

    if (coverageIds !== undefined) {
      await syncCorporateCoverages(trx, corporateId, coverageIds);
    }
  });

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'admin',
    action: 'update',
    status: 'success',
    referenceId: corporateId,
    referenceType: 'corporate',
    oldData: {
      industry_id: existing.industry_id,
      sub_category_id: existing.sub_category_id,
      business_type_id: existing.business_type_id,
      coverages: existing.coverages,
    },
    newData: {
      ...updates,
      coverageIds,
    },
    meta: { stage: 'corporate_update' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return getCorporateDetails(corporateId);
}

module.exports = {
  getCorporateDetails,
  listCorporateOptions,
  listCorporates,
  updateCorporate,
};
