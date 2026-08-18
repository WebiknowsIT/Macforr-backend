const { AppError, createAuditLog, db } = require('./shared');
const { getSectorById } = require('./sectorsService');
const {
  resolvePublicUploadUrl,
  toStoredUploadPath,
} = require('../../../shared/middlewares/upload.middleware');

const COMPANY_SOURCES = ['system', 'external', 'corporate'];

function normalizeStringArray(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => String(item || '').trim())
    .filter(Boolean);
}

function mapFundamentalsRow(fundamentals = {}) {
  if (!fundamentals || typeof fundamentals !== 'object') {
    return null;
  }

  return {
    exchange: fundamentals.exchange ? String(fundamentals.exchange).trim() : null,
    market_cap: fundamentals.marketCap
      ? String(fundamentals.marketCap).trim()
      : fundamentals.market_cap
        ? String(fundamentals.market_cap).trim()
        : null,
    pe_ratio: fundamentals.peRatio ?? fundamentals.pe_ratio ?? null,
    pb_ratio: fundamentals.pbRatio ?? fundamentals.pb_ratio ?? null,
    roe: fundamentals.roe ?? null,
    dividend_yield: fundamentals.dividendYield ?? fundamentals.dividend_yield ?? null,
    face_value: fundamentals.faceValue ?? fundamentals.face_value ?? null,
    eps: fundamentals.eps ?? null,
  };
}

function mapBoardMembers(boardMembers = []) {
  if (!Array.isArray(boardMembers)) {
    return [];
  }

  return boardMembers
    .map((member, index) => ({
      name: String(member.name || '').trim(),
      designation: String(member.designation || '').trim(),
      sort_order: Number(member.sortOrder ?? member.sort_order ?? index),
    }))
    .filter((member) => member.name && member.designation);
}

function mapDocuments(documents = []) {
  if (!Array.isArray(documents)) {
    return [];
  }

  return documents
    .map((doc, index) => {
      const rawUrl = String(doc.fileUrl || doc.file_url || '').trim();
      return {
        category: String(doc.category || '').trim(),
        label: String(doc.label || '').trim(),
        file_url: toStoredUploadPath(rawUrl) || rawUrl,
        sort_order: Number(doc.sortOrder ?? doc.sort_order ?? index),
      };
    })
    .filter((doc) => doc.category && doc.label && doc.file_url);
}

async function syncCompanyChildren(trx, companyId, payload) {
  if (payload.fundamentals !== undefined) {
    const fundamentals = mapFundamentalsRow(payload.fundamentals);

    if (fundamentals) {
      const existing = await trx('unlisted_company_fundamentals')
        .where({ unlisted_company_id: companyId })
        .first();

      if (existing) {
        await trx('unlisted_company_fundamentals')
          .where({ unlisted_company_id: companyId })
          .update({ ...fundamentals, updated_at: trx.fn.now() });
      } else {
        await trx('unlisted_company_fundamentals').insert({
          unlisted_company_id: companyId,
          ...fundamentals,
        });
      }
    }
  }

  if (payload.boardMembers !== undefined) {
    await trx('unlisted_company_board_members').where({ unlisted_company_id: companyId }).del();
    const boardMembers = mapBoardMembers(payload.boardMembers);

    if (boardMembers.length) {
      await trx('unlisted_company_board_members').insert(
        boardMembers.map((member) => ({
          unlisted_company_id: companyId,
          ...member,
        }))
      );
    }
  }

  if (payload.documents !== undefined) {
    await trx('unlisted_company_documents').where({ unlisted_company_id: companyId }).del();
    const documents = mapDocuments(payload.documents);

    if (documents.length) {
      await trx('unlisted_company_documents').insert(
        documents.map((doc) => ({
          unlisted_company_id: companyId,
          ...doc,
        }))
      );
    }
  }
}

async function loadCompanyChildren(companyId) {
  const [fundamentals, boardMembers, documents] = await Promise.all([
    db('unlisted_company_fundamentals').where({ unlisted_company_id: companyId }).first(),
    db('unlisted_company_board_members')
      .where({ unlisted_company_id: companyId })
      .orderBy('sort_order', 'asc')
      .orderBy('id', 'asc'),
    db('unlisted_company_documents')
      .where({ unlisted_company_id: companyId })
      .orderBy('sort_order', 'asc')
      .orderBy('id', 'asc'),
  ]);

  return {
    fundamentals: fundamentals || null,
    boardMembers,
    documents: (documents || []).map((doc) => ({
      ...doc,
      file_url: resolvePublicUploadUrl(doc.file_url) || doc.file_url,
    })),
  };
}

function formatCompanyRow(row, children = null) {
  const company = {
    id: row.id,
    sectorId: row.sector_id,
    sectorName: row.sector_name || null,
    name: row.name,
    legalName: row.legal_name,
    symbol: row.symbol,
    logoUrl: resolvePublicUploadUrl(row.logo_url) || row.logo_url,
    about: row.about,
    strengths: row.strengths || [],
    weaknesses: row.weaknesses || [],
    corporateId: row.corporate_id,
    source: row.source,
    status: row.status,
    displayOrder: row.display_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };

  if (children) {
    company.fundamentals = children.fundamentals;
    company.boardMembers = children.boardMembers;
    company.documents = children.documents;
  }

  return company;
}

async function listCompanies({ query }) {
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 10), 1);
  const search = String(query.search || '').trim().toLowerCase();
  const status = String(query.status || '').trim();
  const sectorId = Number(query.sectorId || query.sector_id || 0);
  const offset = (page - 1) * limit;

  let baseQuery = db('unlisted_companies as c')
    .leftJoin('sectors as s', 's.id', 'c.sector_id')
    .whereNull('c.deleted_at')
    .whereNull('s.deleted_at');

  if (search) {
    baseQuery = baseQuery.andWhere(function () {
      this.whereRaw('LOWER(c.name) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(c.symbol) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(s.name) like ?', [`%${search}%`]);
    });
  }

  if (status) {
    if (!['active', 'inactive'].includes(status)) {
      throw new AppError('Invalid status filter', 400);
    }
    baseQuery = baseQuery.andWhere('c.status', status);
  }

  if (sectorId) {
    baseQuery = baseQuery.andWhere('c.sector_id', sectorId);
  }

  const totalResult = await baseQuery.clone().count('* as count').first();
  const rows = await baseQuery
    .clone()
    .select(
      'c.id',
      'c.sector_id',
      's.name as sector_name',
      'c.name',
      'c.legal_name',
      'c.symbol',
      'c.logo_url',
      'c.source',
      'c.status',
      'c.display_order',
      'c.created_at',
      'c.updated_at'
    )
    .orderBy('c.display_order', 'asc')
    .orderBy('c.id', 'desc')
    .limit(limit)
    .offset(offset);

  return {
    items: rows.map((row) => formatCompanyRow(row)),
    pagination: {
      page,
      limit,
      total: Number(totalResult.count || 0),
    },
  };
}

async function getCompanyDetails(companyId) {
  const row = await db('unlisted_companies as c')
    .leftJoin('sectors as s', 's.id', 'c.sector_id')
    .select(
      'c.id',
      'c.sector_id',
      's.name as sector_name',
      'c.name',
      'c.legal_name',
      'c.symbol',
      'c.logo_url',
      'c.about',
      'c.strengths',
      'c.weaknesses',
      'c.corporate_id',
      'c.source',
      'c.status',
      'c.display_order',
      'c.created_at',
      'c.updated_at'
    )
    .where('c.id', companyId)
    .whereNull('c.deleted_at')
    .first();

  if (!row) {
    throw new AppError('Company not found', 404);
  }

  const children = await loadCompanyChildren(companyId);
  return formatCompanyRow(row, children);
}

async function addCompany({ payload, actor, context }) {
  const sectorId = Number(payload.sectorId || payload.sector_id);
  const name = String(payload.name || '').trim();

  if (!sectorId || !name) {
    throw new AppError('sectorId and name are required', 400);
  }

  await getSectorById(sectorId);

  const source = payload.source || 'system';

  if (!COMPANY_SOURCES.includes(source)) {
    throw new AppError('Invalid source', 400);
  }

  const status = payload.status === 'inactive' ? 'inactive' : 'active';

  const company = await db.transaction(async (trx) => {
    const [inserted] = await trx('unlisted_companies')
      .insert({
        sector_id: sectorId,
        name,
        legal_name: payload.legalName ? String(payload.legalName).trim() : null,
        symbol: payload.symbol ? String(payload.symbol).trim() : null,
        logo_url: payload.logoUrl
          ? toStoredUploadPath(String(payload.logoUrl).trim()) || String(payload.logoUrl).trim()
          : null,
        about: payload.about ? String(payload.about).trim() : null,
        strengths: normalizeStringArray(payload.strengths),
        weaknesses: normalizeStringArray(payload.weaknesses),
        corporate_id: payload.corporateId ? Number(payload.corporateId) : null,
        source,
        status,
        display_order: Number(payload.displayOrder || 0),
        created_by: actor.id,
        updated_by: actor.id,
      })
      .returning(['id']);

    await syncCompanyChildren(trx, inserted.id, payload);

    return inserted;
  });

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'admin',
    action: 'create',
    status: 'success',
    referenceId: company.id,
    referenceType: 'company',
    newData: { name, sectorId },
    meta: { stage: 'company_create' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return getCompanyDetails(company.id);
}

async function updateCompany({ companyId, payload, actor, context }) {
  const existing = await db('unlisted_companies')
    .where({ id: companyId })
    .whereNull('deleted_at')
    .first();

  if (!existing) {
    throw new AppError('Company not found', 404);
  }

  const updates = {
    updated_by: actor.id,
    updated_at: db.fn.now(),
  };

  if (payload.sectorId !== undefined || payload.sector_id !== undefined) {
    const sectorId = Number(payload.sectorId || payload.sector_id);
    await getSectorById(sectorId);
    updates.sector_id = sectorId;
  }

  if (payload.name !== undefined) {
    const name = String(payload.name).trim();
    if (!name) {
      throw new AppError('name cannot be empty', 400);
    }
    updates.name = name;
  }

  if (payload.legalName !== undefined) {
    updates.legal_name = payload.legalName ? String(payload.legalName).trim() : null;
  }

  if (payload.symbol !== undefined) {
    updates.symbol = payload.symbol ? String(payload.symbol).trim() : null;
  }

  if (payload.logoUrl !== undefined) {
    updates.logo_url = payload.logoUrl
      ? toStoredUploadPath(String(payload.logoUrl).trim()) || String(payload.logoUrl).trim()
      : null;
  }

  if (payload.about !== undefined) {
    updates.about = payload.about ? String(payload.about).trim() : null;
  }

  if (payload.strengths !== undefined) {
    updates.strengths = normalizeStringArray(payload.strengths);
  }

  if (payload.weaknesses !== undefined) {
    updates.weaknesses = normalizeStringArray(payload.weaknesses);
  }

  if (payload.corporateId !== undefined) {
    updates.corporate_id = payload.corporateId ? Number(payload.corporateId) : null;
  }

  if (payload.source !== undefined) {
    if (!COMPANY_SOURCES.includes(payload.source)) {
      throw new AppError('Invalid source', 400);
    }
    updates.source = payload.source;
  }

  if (payload.status !== undefined) {
    if (!['active', 'inactive'].includes(payload.status)) {
      throw new AppError('status must be active or inactive', 400);
    }
    updates.status = payload.status;
  }

  if (payload.displayOrder !== undefined) {
    updates.display_order = Number(payload.displayOrder || 0);
  }

  await db.transaction(async (trx) => {
    if (Object.keys(updates).length > 2) {
      await trx('unlisted_companies').where({ id: companyId }).update(updates);
    }

    await syncCompanyChildren(trx, companyId, payload);
  });

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'admin',
    action: 'update',
    status: 'success',
    referenceId: companyId,
    referenceType: 'company',
    newData: updates,
    meta: { stage: 'company_update' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return getCompanyDetails(companyId);
}

async function deleteCompany({ companyId, actor, context }) {
  const existing = await db('unlisted_companies')
    .where({ id: companyId })
    .whereNull('deleted_at')
    .first();

  if (!existing) {
    throw new AppError('Company not found', 404);
  }

  const linkedAsset = await db('unlisted_shares')
    .where({ unlisted_company_id: companyId })
    .whereNull('deleted_at')
    .first();

  if (linkedAsset) {
    throw new AppError('Cannot delete company linked to unlisted shares', 409);
  }

  await db('unlisted_companies').where({ id: companyId }).update({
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
    referenceId: companyId,
    referenceType: 'company',
    meta: { stage: 'company_delete' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });
}

async function listActiveCompanies() {
  return db('unlisted_companies as c')
    .leftJoin('sectors as s', 's.id', 'c.sector_id')
    .whereNull('c.deleted_at')
    .where('c.status', 'active')
    .select('c.id', 'c.name', 's.name as sector_name')
    .orderBy('c.display_order', 'asc')
    .orderBy('c.name', 'asc');
}

module.exports = {
  addCompany,
  deleteCompany,
  getCompanyDetails,
  listActiveCompanies,
  listCompanies,
  updateCompany,
};
