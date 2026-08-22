const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');
const { createAuditLog } = require('../../../shared/utils/auditLogger');
const {
  buildCorporateProfileDocUrl,
  resolvePublicUploadUrl,
  toStoredUploadPath,
} = require('../../../shared/middlewares/upload.middleware');

/** Profile-managed docs only (multi-upload allowed). KYC types are read-only. */
const DOCUMENT_TYPES = ['important'];
const KYC_DOCUMENT_TYPES = ['pan', 'gst', 'incorporation', 'bank_proof', 'aadhaar'];
const HOLDING_TYPES = ['gold', 'silver', 'unlisted_share', 'fd', 'ipo'];

async function loadCorporateByUserId(userId) {
  const user = await db('users').where({ id: userId }).whereNull('deleted_at').first();

  if (!user || user.role !== 'corporate') {
    throw new AppError('Corporate user not found', 404);
  }

  const corporate = await db('corporates')
    .where({ user_id: userId })
    .whereNull('deleted_at')
    .first();

  if (!corporate) {
    throw new AppError('Corporate profile not found', 404);
  }

  return { user, corporate };
}

function parseMeta(meta) {
  if (!meta) return null;
  if (typeof meta === 'object') return meta;
  try {
    return JSON.parse(meta);
  } catch {
    return null;
  }
}

function formatHolding(row) {
  return {
    id: Number(row.id),
    type: row.type,
    name: row.name,
    investedAmount: Number(row.invested_amount || 0),
    currentValue: Number(row.current_value || 0),
    changePercent: row.change_percent != null ? Number(row.change_percent) : 0,
    meta: parseMeta(row.meta),
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function formatDocument(row, source = 'corporate') {
  const type = row.type || row.document_type;
  const editable = source === 'corporate' && type === 'important';

  return {
    id: Number(row.id),
    source,
    type,
    label: row.label || null,
    documentNumber: row.document_number || null,
    fileUrl: resolvePublicUploadUrl(row.file_url) || row.file_url || null,
    status: row.status || 'pending',
    editable,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function listCoverages(corporateId) {
  return db('corporate_cities as cc')
    .innerJoin('cities as cov', 'cov.id', 'cc.city_id')
    .where('cc.corporate_id', corporateId)
    .whereNull('cov.deleted_at')
    .select('cov.id', 'cov.name')
    .orderBy('cov.name', 'asc');
}

async function listHoldings(corporateId) {
  const rows = await db('corporate_portfolio_holdings')
    .where({ corporate_id: corporateId, status: 'active' })
    .whereNull('deleted_at')
    .orderBy('id', 'asc');

  return rows.map(formatHolding);
}

function summarizePortfolio(holdings) {
  const totalInvested = holdings.reduce((sum, item) => sum + item.investedAmount, 0);
  const currentValue = holdings.reduce((sum, item) => sum + item.currentValue, 0);

  return {
    totalInvested,
    currentValue,
    changePercent:
      totalInvested > 0
        ? Number((((currentValue - totalInvested) / totalInvested) * 100).toFixed(2))
        : 0,
    items: holdings,
  };
}

async function listDocuments(corporateId, userId) {
  const [corpDocs, kycRequest] = await Promise.all([
    db('corporate_documents')
      .where({ corporate_id: corporateId })
      .whereNull('deleted_at')
      .orderBy('id', 'asc'),
    userId
      ? db('kyc_requests')
          .where({ user_id: userId })
          .whereNull('deleted_at')
          .orderBy('id', 'desc')
          .first()
      : null,
  ]);

  // Profile/important docs only from corporate_documents (editable).
  // KYC-mirrored rows (pan/gst/...) are excluded here to avoid duplicates.
  const docs = corpDocs
    .filter((row) => !KYC_DOCUMENT_TYPES.includes(row.type))
    .map((row) => formatDocument(row, 'corporate'));

  if (kycRequest) {
    const kycDocs = await db('kyc_documents')
      .where({ kyc_request_id: kycRequest.id })
      .whereNull('deleted_at')
      .orderBy('id', 'asc');

    for (const row of kycDocs) {
      docs.push(formatDocument(row, 'kyc'));
    }
  }

  return docs;
}

async function buildHeader({ user, corporate }) {
  return {
    userId: user.id,
    corporateId: Number(corporate.id),
    name: user.name,
    companyName: corporate.company_name,
    tagline: corporate.tagline || null,
    bio: corporate.bio || null,
    logoUrl: resolvePublicUploadUrl(corporate.logo_url) || corporate.logo_url || null,
    coverImage: resolvePublicUploadUrl(corporate.cover_image) || corporate.cover_image || null,
    isProfileVerified: Boolean(corporate.is_profile_verified),
    boost: {
      enabled: Boolean(corporate.boost_enabled),
      message: corporate.boost_message || null,
      discountPercent: corporate.boost_discount_percent ?? null,
    },
  };
}

async function getPersonal({ userId }) {
  const { user, corporate } = await loadCorporateByUserId(userId);

  return {
    name: user.name,
    email: user.email,
    phone: user.phone,
    phoneIsdCode: user.phone_isd_code || '+91',
    bio: corporate.bio || null,
    workLocation: corporate.work_location || null,
    linkedin: corporate.linkedin || null,
    introVideoUrl: corporate.intro_video_url || null,
    media: corporate.intro_video_url
      ? [{ type: 'intro_video', url: corporate.intro_video_url }]
      : [],
  };
}

async function updatePersonal({ userId, payload, context }) {
  const { user, corporate } = await loadCorporateByUserId(userId);

  const userUpdates = { updated_at: db.fn.now() };
  const corpUpdates = { updated_at: db.fn.now() };

  if (payload.name !== undefined) {
    const name = String(payload.name || '').trim();
    if (!name) throw new AppError('name cannot be empty', 400);
    userUpdates.name = name;
  }

  if (payload.bio !== undefined) {
    corpUpdates.bio = payload.bio ? String(payload.bio).trim() : null;
  }

  if (payload.workLocation !== undefined) {
    corpUpdates.work_location = payload.workLocation
      ? String(payload.workLocation).trim()
      : null;
  }

  if (payload.linkedin !== undefined) {
    corpUpdates.linkedin = payload.linkedin ? String(payload.linkedin).trim() : null;
  }

  if (payload.introVideoUrl !== undefined) {
    corpUpdates.intro_video_url = payload.introVideoUrl
      ? String(payload.introVideoUrl).trim()
      : null;
  }

  await db.transaction(async (trx) => {
    if (Object.keys(userUpdates).length > 1) {
      await trx('users').where({ id: user.id }).update(userUpdates);
    }
    if (Object.keys(corpUpdates).length > 1) {
      await trx('corporates').where({ id: corporate.id }).update(corpUpdates);
    }
  });

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'corporate',
    action: 'update',
    status: 'success',
    referenceId: corporate.id,
    referenceType: 'corporate',
    meta: { stage: 'personal' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return getPersonal({ userId });
}

async function getCompany({ userId }) {
  const { corporate } = await loadCorporateByUserId(userId);

  const [industry, subCategory, businessType, coverages] = await Promise.all([
    corporate.category_id
      ? db('categories').where({ id: corporate.category_id }).whereNull('deleted_at').first()
      : null,
    corporate.subcategory_id
      ? db('subcategories')
          .where({ id: corporate.subcategory_id })
          .whereNull('deleted_at')
          .first()
      : null,
    corporate.business_type_id
      ? db('business_types')
          .where({ id: corporate.business_type_id })
          .whereNull('deleted_at')
          .first()
      : null,
    listCoverages(corporate.id),
  ]);

  return {
    companyName: corporate.company_name,
    registrationNumber: corporate.registration_number || null,
    companyType: corporate.company_type || null,
    tagline: corporate.tagline || null,
    description: corporate.description || null,
    established: corporate.established || null,
    website: corporate.website || null,
    headOffice: corporate.head_office || null,
    address: corporate.address || null,
    logoUrl: resolvePublicUploadUrl(corporate.logo_url) || corporate.logo_url || null,
    coverImage: resolvePublicUploadUrl(corporate.cover_image) || corporate.cover_image || null,
    mapImage: resolvePublicUploadUrl(corporate.map_image) || corporate.map_image || null,
    categoryId: corporate.category_id ? Number(corporate.category_id) : null,
    categoryName: industry?.name || null,
    industryId: corporate.category_id ? Number(corporate.category_id) : null,
    industryName: industry?.name || null,
    subcategoryId: corporate.subcategory_id ? Number(corporate.subcategory_id) : null,
    subcategoryName: subCategory?.name || null,
    subCategoryId: corporate.subcategory_id ? Number(corporate.subcategory_id) : null,
    subCategoryName: subCategory?.name || null,
    businessTypeId: corporate.business_type_id ? Number(corporate.business_type_id) : null,
    businessTypeName: businessType?.name || null,
    coverages,
  };
}

async function updateCompany({ userId, payload, context }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const updates = { updated_at: db.fn.now() };

  if (payload.companyName !== undefined) {
    const companyName = String(payload.companyName || '').trim();
    if (!companyName) throw new AppError('companyName cannot be empty', 400);
    updates.company_name = companyName;
  }

  const nullableMap = [
    ['registrationNumber', 'registration_number'],
    ['companyType', 'company_type'],
    ['tagline', 'tagline'],
    ['description', 'description'],
    ['established', 'established'],
    ['website', 'website'],
    ['headOffice', 'head_office'],
    ['address', 'address'],
    ['logoUrl', 'logo_url'],
    ['coverImage', 'cover_image'],
    ['mapImage', 'map_image'],
  ];

  const uploadColumns = new Set(['logo_url', 'cover_image', 'map_image']);

  for (const [key, column] of nullableMap) {
    if (payload[key] !== undefined) {
      const raw = payload[key] ? String(payload[key]).trim() : null;
      updates[column] =
        raw && uploadColumns.has(column) ? toStoredUploadPath(raw) || raw : raw;
    }
  }

  if (payload.categoryId !== undefined || payload.industryId !== undefined) {
    updates.category_id = payload.categoryId ?? payload.industryId
      ? Number(payload.categoryId ?? payload.industryId)
      : null;
  }
  if (payload.subcategoryId !== undefined || payload.subCategoryId !== undefined) {
    updates.subcategory_id = payload.subcategoryId ?? payload.subCategoryId
      ? Number(payload.subcategoryId ?? payload.subCategoryId)
      : null;
  }
  if (payload.businessTypeId !== undefined) {
    updates.business_type_id = payload.businessTypeId ? Number(payload.businessTypeId) : null;
  }

  await db('corporates').where({ id: corporate.id }).update(updates);

  if (Array.isArray(payload.cityIds || payload.coverageIds)) {
    const uniqueIds = [
      ...new Set(
        (payload.cityIds || payload.coverageIds)
          .map((id) => Number(id))
          .filter((id) => Number.isInteger(id) && id > 0)
      ),
    ];

    await db.transaction(async (trx) => {
      await trx('corporate_cities').where({ corporate_id: corporate.id }).del();
      if (uniqueIds.length) {
        await trx('corporate_cities').insert(
          uniqueIds.map((cityId) => ({
            corporate_id: corporate.id,
            city_id: cityId,
          }))
        );
      }
    });
  }

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'corporate',
    action: 'update',
    status: 'success',
    referenceId: corporate.id,
    referenceType: 'corporate',
    meta: { stage: 'company' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return getCompany({ userId });
}

async function getPortfolio({ userId }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const holdings = await listHoldings(corporate.id);
  return summarizePortfolio(holdings);
}

async function getAssets({ userId }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const holdings = await listHoldings(corporate.id);

  return {
    items: holdings.map((item) => ({
      ...item,
      detail: item.meta || {},
    })),
  };
}

async function getDocuments({ userId }) {
  const { user, corporate } = await loadCorporateByUserId(userId);
  const documents = await listDocuments(corporate.id, user.id);
  return { items: documents };
}

async function uploadDocument({ userId, payload, file, req, context }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const type = String(payload.type || 'important').trim().toLowerCase() || 'important';

  if (!DOCUMENT_TYPES.includes(type)) {
    throw new AppError(
      `Only important documents can be uploaded here (not KYC). type must be one of: ${DOCUMENT_TYPES.join(', ')}`,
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
      corporate_id: corporate.id,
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
      'updated_at',
    ]);

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'corporate',
    action: 'create',
    status: 'success',
    referenceId: inserted.id,
    referenceType: 'corporate_document',
    meta: { stage: 'document_upload', type, label },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return formatDocument(inserted, 'corporate');
}

async function getManageProfile({ userId }) {
  const { user, corporate } = await loadCorporateByUserId(userId);
  const [header, personal, company, portfolio, assets, documents] = await Promise.all([
    buildHeader({ user, corporate }),
    getPersonal({ userId }),
    getCompany({ userId }),
    getPortfolio({ userId }),
    getAssets({ userId }),
    getDocuments({ userId }),
  ]);

  return {
    header,
    tabs: {
      personal,
      company,
      portfolio,
      assets,
      documents,
    },
  };
}

module.exports = {
  DOCUMENT_TYPES,
  KYC_DOCUMENT_TYPES,
  HOLDING_TYPES,
  getManageProfile,
  getPersonal,
  updatePersonal,
  getCompany,
  updateCompany,
  getPortfolio,
  getAssets,
  getDocuments,
  uploadDocument,
  listHoldings,
  summarizePortfolio,
  listDocuments,
  formatHolding,
  formatDocument,
  loadCorporateByUserId,
};
