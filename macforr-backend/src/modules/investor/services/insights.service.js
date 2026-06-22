const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');

async function listInvestorInsights({ query }) {
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 10), 1);
  const search = String(query.search || '').trim().toLowerCase();
  const companyId = Number(query.companyId || query.unlistedCompanyId || 0);
  const unlistedShareId = Number(query.unlistedShareId || 0);
  const offset = (page - 1) * limit;

  let baseQuery = db('insights as i')
    .leftJoin('unlisted_companies as c', 'c.id', 'i.unlisted_company_id')
    .leftJoin('unlisted_shares as a', 'a.id', 'i.unlisted_share_id')
    .where('i.status', 'published')
    .whereNull('i.deleted_at');

  if (search) {
    baseQuery = baseQuery.andWhere(function () {
      this.whereRaw('LOWER(i.title) like ?', [`%${search}%`]).orWhereRaw(
        'LOWER(i.summary) like ?',
        [`%${search}%`]
      );
    });
  }

  if (companyId) {
    baseQuery = baseQuery.andWhere('i.unlisted_company_id', companyId);
  }

  if (unlistedShareId) {
    baseQuery = baseQuery.andWhere('i.unlisted_share_id', unlistedShareId);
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
      'i.is_featured',
      'i.published_at'
    )
    .orderBy('i.is_featured', 'desc')
    .orderBy('i.published_at', 'desc')
    .orderBy('i.id', 'desc')
    .limit(limit)
    .offset(offset);

  return {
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
      isFeatured: Boolean(row.is_featured),
      publishedAt: row.published_at,
    })),
    pagination: {
      page,
      limit,
      total: Number(totalResult.count || 0),
    },
  };
}

async function getInvestorInsightById(insightId) {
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
      'i.published_at',
      'i.is_featured'
    )
    .where('i.id', insightId)
    .where('i.status', 'published')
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
    isFeatured: Boolean(row.is_featured),
    publishedAt: row.published_at,
  };
}

module.exports = {
  getInvestorInsightById,
  listInvestorInsights,
};
