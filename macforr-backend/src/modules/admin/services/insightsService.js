const { AppError, createAuditLog, db } = require('./shared');

const INSIGHT_STATUSES = ['draft', 'published'];

function toDateOrNull(value) {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

async function listInsights({ query }) {
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 10), 1);
  const search = String(query.search || '').trim().toLowerCase();
  const status = String(query.status || '').trim();
  const companyId = Number(query.companyId || query.unlistedCompanyId || 0);
  const offset = (page - 1) * limit;

  let baseQuery = db('insights as i')
    .leftJoin('unlisted_companies as c', 'c.id', 'i.unlisted_company_id')
    .leftJoin('unlisted_shares as a', 'a.id', 'i.unlisted_share_id')
    .whereNull('i.deleted_at');

  if (search) {
    baseQuery = baseQuery.andWhere(function () {
      this.whereRaw('LOWER(i.title) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(c.name) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(a.name) like ?', [`%${search}%`]);
    });
  }

  if (status) {
    if (!INSIGHT_STATUSES.includes(status)) {
      throw new AppError('Invalid status filter', 400);
    }
    baseQuery = baseQuery.andWhere('i.status', status);
  }

  if (companyId) {
    baseQuery = baseQuery.andWhere('i.unlisted_company_id', companyId);
  }

  const totalResult = await baseQuery.clone().count('* as count').first();
  const rows = await baseQuery
    .clone()
    .select(
      'i.id',
      'i.unlisted_company_id',
      'c.name as company_name',
      'i.unlisted_share_id',
      'a.name as unlisted_share_name',
      'i.title',
      'i.summary',
      'i.article_url',
      'i.thumbnail_url',
      'i.status',
      'i.is_featured',
      'i.published_at',
      'i.created_at',
      'i.updated_at'
    )
    .orderBy('i.is_featured', 'desc')
    .orderBy('i.published_at', 'desc')
    .orderBy('i.id', 'desc')
    .limit(limit)
    .offset(offset);

  return {
    statuses: INSIGHT_STATUSES,
    items: rows.map((row) => ({
      id: row.id,
      companyId: row.unlisted_company_id,
      companyName: row.company_name,
      unlistedShareId: row.unlisted_share_id,
      unlistedShareName: row.unlisted_share_name,
      title: row.title,
      summary: row.summary,
      articleUrl: row.article_url,
      thumbnailUrl: row.thumbnail_url,
      status: row.status,
      isFeatured: Boolean(row.is_featured),
      publishedAt: row.published_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })),
    pagination: {
      page,
      limit,
      total: Number(totalResult.count || 0),
    },
  };
}

async function getInsightById(insightId) {
  const row = await db('insights as i')
    .leftJoin('unlisted_companies as c', 'c.id', 'i.unlisted_company_id')
    .leftJoin('unlisted_shares as a', 'a.id', 'i.unlisted_share_id')
    .select(
      'i.id',
      'i.unlisted_company_id',
      'c.name as company_name',
      'i.unlisted_share_id',
      'a.name as unlisted_share_name',
      'i.title',
      'i.summary',
      'i.content',
      'i.article_url',
      'i.thumbnail_url',
      'i.status',
      'i.is_featured',
      'i.published_at',
      'i.created_at',
      'i.updated_at'
    )
    .where('i.id', insightId)
    .whereNull('i.deleted_at')
    .first();

  if (!row) {
    throw new AppError('Insight not found', 404);
  }

  return {
    id: row.id,
    companyId: row.unlisted_company_id,
    companyName: row.company_name,
    unlistedShareId: row.unlisted_share_id,
    unlistedShareName: row.unlisted_share_name,
    title: row.title,
    summary: row.summary,
    content: row.content,
    articleUrl: row.article_url,
    thumbnailUrl: row.thumbnail_url,
    status: row.status,
    isFeatured: Boolean(row.is_featured),
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function addInsight({ payload, actor, context }) {
  const title = String(payload.title || '').trim();
  if (!title) {
    throw new AppError('title is required', 400);
  }

  const status = payload.status || 'draft';
  if (!INSIGHT_STATUSES.includes(status)) {
    throw new AppError('status must be draft or published', 400);
  }

  const companyId = payload.companyId ? Number(payload.companyId) : null;
  const unlistedShareId = payload.unlistedShareId
    ? Number(payload.unlistedShareId)
    : null;

  const [insight] = await db('insights')
    .insert({
      unlisted_company_id: companyId,
      unlisted_share_id: unlistedShareId,
      title,
      summary: payload.summary ? String(payload.summary).trim() : null,
      content: payload.content ? String(payload.content).trim() : null,
      article_url: payload.articleUrl ? String(payload.articleUrl).trim() : null,
      thumbnail_url: payload.thumbnailUrl ? String(payload.thumbnailUrl).trim() : null,
      status,
      is_featured: Boolean(payload.isFeatured),
      published_at:
        status === 'published'
          ? toDateOrNull(payload.publishedAt) || db.fn.now()
          : null,
      created_by: actor.id,
      updated_by: actor.id,
    })
    .returning(['id']);

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'admin',
    action: 'create',
    status: 'success',
    referenceId: insight.id,
    referenceType: 'insight',
    newData: { title, status },
    meta: { stage: 'insight_create' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return getInsightById(insight.id);
}

async function updateInsight({ insightId, payload, actor, context }) {
  await getInsightById(insightId);

  const updates = {
    updated_by: actor.id,
    updated_at: db.fn.now(),
  };

  if (payload.title !== undefined) {
    const title = String(payload.title).trim();
    if (!title) throw new AppError('title cannot be empty', 400);
    updates.title = title;
  }
  if (payload.companyId !== undefined) {
    updates.unlisted_company_id = payload.companyId ? Number(payload.companyId) : null;
  }
  if (payload.unlistedShareId !== undefined) {
    updates.unlisted_share_id = payload.unlistedShareId
      ? Number(payload.unlistedShareId)
      : null;
  }
  if (payload.summary !== undefined) {
    updates.summary = payload.summary ? String(payload.summary).trim() : null;
  }
  if (payload.content !== undefined) {
    updates.content = payload.content ? String(payload.content).trim() : null;
  }
  if (payload.articleUrl !== undefined) {
    updates.article_url = payload.articleUrl ? String(payload.articleUrl).trim() : null;
  }
  if (payload.thumbnailUrl !== undefined) {
    updates.thumbnail_url = payload.thumbnailUrl
      ? String(payload.thumbnailUrl).trim()
      : null;
  }
  if (payload.status !== undefined) {
    if (!INSIGHT_STATUSES.includes(payload.status)) {
      throw new AppError('status must be draft or published', 400);
    }
    updates.status = payload.status;
    if (payload.status === 'published' && payload.publishedAt === undefined) {
      updates.published_at = db.fn.now();
    }
  }
  if (payload.publishedAt !== undefined) {
    updates.published_at = toDateOrNull(payload.publishedAt);
  }
  if (payload.isFeatured !== undefined) {
    updates.is_featured = Boolean(payload.isFeatured);
  }

  await db('insights').where({ id: insightId }).update(updates);

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'admin',
    action: 'update',
    status: 'success',
    referenceId: insightId,
    referenceType: 'insight',
    newData: updates,
    meta: { stage: 'insight_update' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return getInsightById(insightId);
}

async function deleteInsight({ insightId, actor, context }) {
  await getInsightById(insightId);

  await db('insights').where({ id: insightId }).update({
    deleted_at: db.fn.now(),
    updated_by: actor.id,
    updated_at: db.fn.now(),
  });

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'admin',
    action: 'delete',
    status: 'success',
    referenceId: insightId,
    referenceType: 'insight',
    meta: { stage: 'insight_delete' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });
}

module.exports = {
  INSIGHT_STATUSES,
  addInsight,
  deleteInsight,
  getInsightById,
  listInsights,
  updateInsight,
};
