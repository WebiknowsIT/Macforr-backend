const { AppError, createAuditLog, db } = require('./shared');
const { resolveOptionalFk } = require('./lookupMasterService');
const {
  buildCorporateProfileDocUrl,
  resolvePublicUploadUrl,
  toStoredUploadPath,
  deleteLocalCorporateLogo,
} = require('../../../shared/middlewares/upload.middleware');

const KYC_DOCUMENT_TYPES = ['pan', 'gst', 'incorporation', 'bank_proof', 'aadhaar'];
const PROFILE_DOCUMENT_TYPES = ['important'];

const UPLOAD_MEDIA_COLUMNS = new Set(['cover_image', 'map_image', 'logo_url']);

function resolveCorporateMediaFields(row) {
  if (!row) return row;
  return {
    ...row,
    cover_image: resolvePublicUploadUrl(row.cover_image) || row.cover_image || null,
    map_image: resolvePublicUploadUrl(row.map_image) || row.map_image || null,
    logo_url: resolvePublicUploadUrl(row.logo_url) || row.logo_url || null,
    logoUrl: row.logoUrl != null ? resolvePublicUploadUrl(row.logoUrl) || row.logoUrl : row.logoUrl,
    industry_id: row.category_id ?? row.industry_id ?? null,
    industry_name: row.category_name ?? row.industry_name ?? null,
    sub_category_id: row.subcategory_id ?? row.sub_category_id ?? null,
    sub_category_name: row.subcategory_name ?? row.sub_category_name ?? null,
  };
}

async function listCoveragesForCorporateIds(corporateIds) {
  if (!corporateIds.length) {
    return new Map();
  }

  const rows = await db('corporate_cities as cc')
    .innerJoin('cities as cov', 'cov.id', 'cc.city_id')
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
  const rows = await db('corporates as c')
    .leftJoin('users as u', 'u.id', 'c.user_id')
    .leftJoin('subcategories as sc', 'sc.id', 'c.subcategory_id')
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

  return rows.map((row) => resolveCorporateMediaFields(row));
}

async function listCorporates({ query }) {
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 10), 1);
  const search = String(query.search || '').trim().toLowerCase();
  const offset = (page - 1) * limit;

  let baseQuery = db('corporates as c')
    .leftJoin('users as u', 'u.id', 'c.user_id')
    .leftJoin('categories as ind', 'ind.id', 'c.category_id')
    .leftJoin('subcategories as sc', 'sc.id', 'c.subcategory_id')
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
      'c.category_id',
      'ind.name as category_name',
      'c.subcategory_id',
      'sc.name as subcategory_name',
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
      ...resolveCorporateMediaFields(item),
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
    .leftJoin('categories as ind', 'ind.id', 'c.category_id')
    .leftJoin('subcategories as sc', 'sc.id', 'c.subcategory_id')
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
      'c.bio',
      'c.work_location',
      'c.intro_video_url',
      'c.is_profile_verified',
      'c.boost_enabled',
      'c.boost_message',
      'c.boost_discount_percent',
      'c.category_id',
      'ind.name as category_name',
      'c.subcategory_id',
      'sc.name as subcategory_name',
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
  const holdings = await listHoldingsForCorporate(corporate.id);
  const documents = await listDocumentsForCorporate(corporate.id, corporate.user_id);
  const portfolio = summarizeHoldings(holdings);

  return {
    ...resolveCorporateMediaFields(corporate),
    coverages: coverageMap.get(corporate.id) || [],
    holdings,
    documents,
    portfolio,
  };
}

async function listHoldingsForCorporate(corporateId) {
  const rows = await db('corporate_portfolio_holdings')
    .where({ corporate_id: corporateId })
    .whereNull('deleted_at')
    .orderBy('id', 'asc');

  return rows.map((row) => ({
    id: Number(row.id),
    type: row.type,
    name: row.name,
    invested_amount: Number(row.invested_amount || 0),
    current_value: Number(row.current_value || 0),
    change_percent: row.change_percent != null ? Number(row.change_percent) : 0,
    meta: typeof row.meta === 'string' ? JSON.parse(row.meta) : row.meta,
    status: row.status,
  }));
}

function summarizeHoldings(holdings) {
  const totalInvested = holdings.reduce((sum, item) => sum + Number(item.invested_amount || 0), 0);
  const currentValue = holdings.reduce((sum, item) => sum + Number(item.current_value || 0), 0);

  return {
    total_invested: totalInvested,
    current_value: currentValue,
    change_percent:
      totalInvested > 0
        ? Number((((currentValue - totalInvested) / totalInvested) * 100).toFixed(2))
        : 0,
  };
}

async function listDocumentsForCorporate(corporateId, userId) {
  const corpDocs = await db('corporate_documents')
    .where({ corporate_id: corporateId })
    .whereNull('deleted_at')
    .orderBy('id', 'asc');

  const docs = corpDocs
    .filter((row) => !KYC_DOCUMENT_TYPES.includes(row.type))
    .map((row) => ({
      id: Number(row.id),
      source: 'corporate',
      type: row.type,
      label: row.label || null,
      document_number: row.document_number,
      file_url: resolvePublicUploadUrl(row.file_url) || row.file_url,
      status: row.status,
      editable: row.type === 'important',
      created_at: row.created_at,
    }));

  if (userId) {
    const kycRequest = await db('kyc_requests')
      .where({ user_id: userId })
      .whereNull('deleted_at')
      .orderBy('id', 'desc')
      .first();

    if (kycRequest) {
      const kycDocs = await db('kyc_documents')
        .where({ kyc_request_id: kycRequest.id })
        .whereNull('deleted_at')
        .orderBy('id', 'asc');

      for (const row of kycDocs) {
        docs.push({
          id: Number(row.id),
          source: 'kyc',
          type: row.document_type || row.type,
          label: null,
          document_number: row.document_number,
          file_url: resolvePublicUploadUrl(row.file_url) || row.file_url,
          status: row.status || 'pending',
          editable: false,
          created_at: row.created_at,
        });
      }
    }
  }

  return docs;
}

async function uploadCorporateDocument({ corporateId, payload, file, req, actor, context }) {
  const corporate = await db('corporates')
    .where({ id: corporateId })
    .whereNull('deleted_at')
    .first();

  if (!corporate) {
    throw new AppError('Corporate not found', 404);
  }

  const type = String(payload.type || 'important').trim().toLowerCase() || 'important';

  if (!PROFILE_DOCUMENT_TYPES.includes(type)) {
    throw new AppError(
      `Only important documents can be uploaded here (KYC documents are read-only). type must be one of: ${PROFILE_DOCUMENT_TYPES.join(', ')}`,
      400
    );
  }

  if (!file) {
    throw new AppError('PDF file is required', 400);
  }

  const fileUrl = buildCorporateProfileDocUrl(req, file.filename);
  const documentNumber = payload.documentNumber
    ? String(payload.documentNumber).trim()
    : null;
  const label = payload.label ? String(payload.label).trim() : null;

  // Multiple uploads of the same type are intentionally allowed.
  const [inserted] = await db('corporate_documents')
    .insert({
      corporate_id: corporateId,
      type,
      label,
      document_number: documentNumber,
      file_url: fileUrl,
      status: 'pending',
      created_at: db.fn.now(),
      updated_at: db.fn.now(),
    })
    .returning([
      'id',
      'type',
      'label',
      'document_number',
      'file_url',
      'status',
      'created_at',
    ]);

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'admin',
    action: 'create',
    status: 'success',
    referenceId: inserted.id,
    referenceType: 'corporate_document',
    meta: { stage: 'admin_document_upload', corporateId, type, label },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    id: Number(inserted.id),
    source: 'corporate',
    type: inserted.type,
    label: inserted.label || null,
    document_number: inserted.document_number,
    file_url: resolvePublicUploadUrl(inserted.file_url) || inserted.file_url,
    status: inserted.status,
    editable: true,
    created_at: inserted.created_at,
  };
}

async function deleteCorporateDocument({ corporateId, documentId, actor, context }) {
  const doc = await db('corporate_documents')
    .where({ id: documentId, corporate_id: corporateId })
    .whereNull('deleted_at')
    .first();

  if (!doc) {
    throw new AppError('Document not found', 404);
  }

  if (doc.type !== 'important' || KYC_DOCUMENT_TYPES.includes(doc.type)) {
    throw new AppError('KYC documents cannot be deleted from admin profile', 400);
  }

  await db('corporate_documents').where({ id: documentId }).update({
    deleted_at: db.fn.now(),
    updated_at: db.fn.now(),
  });

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'admin',
    action: 'delete',
    status: 'success',
    referenceId: documentId,
    referenceType: 'corporate_document',
    meta: { stage: 'admin_document_delete', corporateId, type: doc.type },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return { id: Number(documentId), deleted: true };
}

async function syncHoldings(trx, corporateId, holdings) {
  await trx('corporate_portfolio_holdings')
    .where({ corporate_id: corporateId })
    .update({ deleted_at: trx.fn.now(), updated_at: trx.fn.now() });

  if (!Array.isArray(holdings) || !holdings.length) {
    return;
  }

  const allowed = new Set(['gold', 'silver', 'unlisted_share', 'fd', 'ipo']);
  const rows = [];

  for (const item of holdings) {
    const type = String(item.type || '').trim();
    if (!allowed.has(type)) {
      throw new AppError(`Invalid holding type: ${type}`, 400);
    }
    const name = String(item.name || '').trim();
    if (!name) {
      throw new AppError('Holding name is required', 400);
    }

    rows.push({
      corporate_id: corporateId,
      type,
      name,
      invested_amount: Number(item.investedAmount ?? item.invested_amount ?? 0),
      current_value: Number(item.currentValue ?? item.current_value ?? 0),
      change_percent: Number(item.changePercent ?? item.change_percent ?? 0),
      meta: item.meta ? JSON.stringify(item.meta) : null,
      status: item.status === 'inactive' ? 'inactive' : 'active',
      created_at: trx.fn.now(),
      updated_at: trx.fn.now(),
      deleted_at: null,
    });
  }

  await trx('corporate_portfolio_holdings').insert(rows);
}

async function syncCorporateCities(trx, corporateId, cityIds) {
  await trx('corporate_cities').where({ corporate_id: corporateId }).del();

  if (!cityIds.length) {
    return;
  }

  await trx('corporate_cities').insert(
    cityIds.map((cityId) => ({
      corporate_id: corporateId,
      city_id: cityId,
    }))
  );
}

async function resolveCityIds(cityIds) {
  if (cityIds === undefined) {
    return undefined;
  }

  if (!Array.isArray(cityIds)) {
    throw new AppError('cityIds must be an array', 400);
  }

  const uniqueIds = [
    ...new Set(
      cityIds
        .map((id) => Number(id))
        .filter((id) => Number.isInteger(id) && id > 0)
    ),
  ];

  if (!uniqueIds.length) {
    return [];
  }

  const rows = await db('cities')
    .whereIn('id', uniqueIds)
    .whereNull('deleted_at')
    .where('status', 'active')
    .select('id');

  if (rows.length !== uniqueIds.length) {
    throw new AppError('One or more cities are invalid or inactive', 400);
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
    ['bio', 'bio'],
    ['workLocation', 'work_location'],
    ['introVideoUrl', 'intro_video_url'],
    ['boostMessage', 'boost_message'],
  ];

  for (const [payloadKey, column] of nullableStringFields) {
    if (payload[payloadKey] !== undefined) {
      const raw = payload[payloadKey]
        ? String(payload[payloadKey]).trim()
        : null;
      updates[column] =
        raw && UPLOAD_MEDIA_COLUMNS.has(column) ? toStoredUploadPath(raw) || raw : raw;
    }
  }

  if (payload.isProfileVerified !== undefined) {
    updates.is_profile_verified = Boolean(payload.isProfileVerified);
  }

  if (payload.boostEnabled !== undefined) {
    updates.boost_enabled = Boolean(payload.boostEnabled);
  }

  if (payload.boostDiscountPercent !== undefined) {
    updates.boost_discount_percent =
      payload.boostDiscountPercent === null || payload.boostDiscountPercent === ''
        ? null
        : Number(payload.boostDiscountPercent);
  }

  if (payload.contactName !== undefined) {
    const contactName = String(payload.contactName || '').trim();
    if (!contactName) {
      throw new AppError('contactName cannot be empty', 400);
    }
  }

  if (payload.status !== undefined) {
    if (!['active', 'inactive', 'blocked', 'pending'].includes(payload.status)) {
      throw new AppError('Invalid corporate status', 400);
    }
    updates.status = payload.status;
  }

  if (payload.categoryId !== undefined || payload.industryId !== undefined) {
    updates.category_id = await resolveOptionalFk(
      'categories',
      payload.categoryId ?? payload.industryId,
      'category'
    );
  }

  if (payload.subcategoryId !== undefined || payload.subCategoryId !== undefined) {
    updates.subcategory_id = await resolveOptionalFk(
      'subcategories',
      payload.subcategoryId ?? payload.subCategoryId,
      'subcategory'
    );
  }

  if (payload.businessTypeId !== undefined) {
    updates.business_type_id = await resolveOptionalFk(
      'business_types',
      payload.businessTypeId,
      'business type'
    );
  }

  const coverageIds = await resolveCityIds(payload.cityIds || payload.coverageIds);
  const shouldSyncHoldings = payload.holdings !== undefined;

  if (shouldSyncHoldings && !Array.isArray(payload.holdings)) {
    throw new AppError('holdings must be an array', 400);
  }

  await db.transaction(async (trx) => {
    await trx('corporates').where({ id: corporateId }).update(updates);

    if (payload.contactName !== undefined) {
      await trx('users')
        .where({ id: existing.user_id })
        .update({
          name: String(payload.contactName).trim(),
          updated_at: trx.fn.now(),
        });
    }

    if (coverageIds !== undefined) {
      await syncCorporateCities(trx, corporateId, coverageIds);
    }

    if (shouldSyncHoldings) {
      await syncHoldings(trx, corporateId, payload.holdings);
    }
  });

  if (
    updates.logo_url !== undefined &&
    existing.logo_url &&
    existing.logo_url !== updates.logo_url
  ) {
    deleteLocalCorporateLogo(existing.logo_url);
  }

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'admin',
    action: 'update',
    status: 'success',
    referenceId: corporateId,
    referenceType: 'corporate',
    oldData: {
      category_id: existing.category_id ?? existing.industry_id,
      subcategory_id: existing.subcategory_id ?? existing.sub_category_id,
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
  uploadCorporateDocument,
  deleteCorporateDocument,
};
