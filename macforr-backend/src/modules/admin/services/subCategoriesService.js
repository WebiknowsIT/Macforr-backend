const { AppError, db } = require('./shared');
const { createLookupMasterService, resolveOptionalFk } = require('./lookupMasterService');

async function resolveIndustryId(payload) {
  if (payload.industryId === undefined) {
    return {};
  }

  return {
    industry_id: await resolveOptionalFk('industries', payload.industryId, 'industry'),
  };
}

const base = createLookupMasterService({
  table: 'sub_categories',
  label: 'Sub category',
  referenceType: 'sub_category',
  selectFields: [
    'id',
    'industry_id',
    'name',
    'slug',
    'description',
    'display_order',
    'status',
    'created_at',
    'updated_at',
  ],
  optionsSelect: ['id', 'industry_id', 'name', 'slug'],
  optionsFilter: (queryBuilder, query) => {
    const industryId = query.industryId || query.industry_id;

    if (industryId) {
      return queryBuilder.andWhere('industry_id', Number(industryId));
    }

    return queryBuilder;
  },
  extraCreateFields: resolveIndustryId,
  extraUpdateFields: resolveIndustryId,
  linkedChecks: [
    {
      table: 'corporates',
      column: 'sub_category_id',
      whereNull: 'deleted_at',
      message: 'Cannot delete sub category linked to corporates',
    },
  ],
});

async function listItems({ query }) {
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 10), 1);
  const search = String(query.search || '').trim().toLowerCase();
  const status = String(query.status || '').trim();
  const industryId = query.industryId || query.industry_id;
  const offset = (page - 1) * limit;

  let baseQuery = db('sub_categories as sc')
    .leftJoin('industries as i', 'i.id', 'sc.industry_id')
    .whereNull('sc.deleted_at');

  if (search) {
    baseQuery = baseQuery.andWhere(function () {
      this.whereRaw('LOWER(sc.name) like ?', [`%${search}%`]).orWhereRaw(
        'LOWER(sc.slug) like ?',
        [`%${search}%`]
      );
    });
  }

  if (status) {
    if (!['active', 'inactive'].includes(status)) {
      throw new AppError('Invalid status filter', 400);
    }
    baseQuery = baseQuery.andWhere('sc.status', status);
  }

  if (industryId) {
    baseQuery = baseQuery.andWhere('sc.industry_id', Number(industryId));
  }

  const totalResult = await baseQuery.clone().count('* as count').first();
  const items = await baseQuery
    .clone()
    .select(
      'sc.id',
      'sc.industry_id',
      'i.name as industry_name',
      'sc.name',
      'sc.slug',
      'sc.description',
      'sc.display_order',
      'sc.status',
      'sc.created_at',
      'sc.updated_at'
    )
    .orderBy('sc.display_order', 'asc')
    .orderBy('sc.id', 'desc')
    .limit(limit)
    .offset(offset);

  return {
    items,
    pagination: {
      page,
      limit,
      total: Number(totalResult.count || 0),
    },
  };
}

async function getById(id) {
  const item = await db('sub_categories as sc')
    .leftJoin('industries as i', 'i.id', 'sc.industry_id')
    .select(
      'sc.id',
      'sc.industry_id',
      'i.name as industry_name',
      'sc.name',
      'sc.slug',
      'sc.description',
      'sc.display_order',
      'sc.status',
      'sc.created_at',
      'sc.updated_at'
    )
    .where('sc.id', id)
    .whereNull('sc.deleted_at')
    .first();

  if (!item) {
    throw new AppError('Sub category not found', 404);
  }

  return item;
}

module.exports = {
  ...base,
  listItems,
  getById,
};
