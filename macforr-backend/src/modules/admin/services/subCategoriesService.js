const { AppError, db } = require('./shared');
const { createLookupMasterService, resolveOptionalFk } = require('./lookupMasterService');

async function resolveCategoryId(payload) {
  const categoryId = payload.categoryId ?? payload.industryId;
  if (categoryId === undefined) {
    return {};
  }

  return {
    category_id: await resolveOptionalFk('categories', categoryId, 'category'),
  };
}

const base = createLookupMasterService({
  table: 'subcategories',
  label: 'Subcategory',
  referenceType: 'subcategory',
  selectFields: [
    'id',
    'category_id',
    'name',
    'slug',
    'description',
    'display_order',
    'status',
    'created_at',
    'updated_at',
  ],
  optionsSelect: ['id', 'category_id', 'name', 'slug'],
  optionsFilter: (queryBuilder, query) => {
    const categoryId = query.categoryId || query.category_id || query.industryId || query.industry_id;

    if (categoryId) {
      return queryBuilder.andWhere('category_id', Number(categoryId));
    }

    return queryBuilder;
  },
  extraCreateFields: resolveCategoryId,
  extraUpdateFields: resolveCategoryId,
  linkedChecks: [
    {
      table: 'corporates',
      column: 'subcategory_id',
      whereNull: 'deleted_at',
      message: 'Cannot delete subcategory linked to corporates',
    },
    {
      table: 'reels',
      column: 'subcategory_id',
      whereNull: 'deleted_at',
      message: 'Cannot delete subcategory linked to reels',
    },
  ],
});

function mapSubcategory(item) {
  if (!item) return item;
  return {
    ...item,
    industry_id: item.category_id,
    industry_name: item.category_name,
  };
}

async function listItems({ query }) {
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 10), 1);
  const search = String(query.search || '').trim().toLowerCase();
  const status = String(query.status || '').trim();
  const categoryId =
    query.categoryId || query.category_id || query.industryId || query.industry_id;
  const offset = (page - 1) * limit;

  let baseQuery = db('subcategories as sc')
    .leftJoin('categories as c', 'c.id', 'sc.category_id')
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

  if (categoryId) {
    baseQuery = baseQuery.andWhere('sc.category_id', Number(categoryId));
  }

  const totalResult = await baseQuery.clone().count('* as count').first();
  const items = await baseQuery
    .clone()
    .select(
      'sc.id',
      'sc.category_id',
      'c.name as category_name',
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
    items: items.map(mapSubcategory),
    pagination: {
      page,
      limit,
      total: Number(totalResult.count || 0),
    },
  };
}

async function getById(id) {
  const item = await db('subcategories as sc')
    .leftJoin('categories as c', 'c.id', 'sc.category_id')
    .select(
      'sc.id',
      'sc.category_id',
      'c.name as category_name',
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
    throw new AppError('Subcategory not found', 404);
  }

  return mapSubcategory(item);
}

async function listActiveOptions(query = {}) {
  const rows = await base.listActiveOptions(query);
  return rows.map((row) => ({
    ...row,
    industry_id: row.category_id,
  }));
}

module.exports = {
  ...base,
  listItems,
  getById,
  listActiveOptions,
};
