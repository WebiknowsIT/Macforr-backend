const { AppError, db } = require('./shared');
const { createLookupMasterService, resolveOptionalFk } = require('./lookupMasterService');

async function resolveStateId(payload) {
  if (payload.stateId === undefined) {
    return {};
  }

  return {
    state_id: await resolveOptionalFk('states', payload.stateId, 'state'),
  };
}

const base = createLookupMasterService({
  table: 'cities',
  label: 'City',
  referenceType: 'city',
  selectFields: [
    'id',
    'state_id',
    'name',
    'slug',
    'description',
    'display_order',
    'status',
    'created_at',
    'updated_at',
  ],
  optionsSelect: ['id', 'state_id', 'name', 'slug'],
  optionsFilter: (queryBuilder, query) => {
    const stateId = query.stateId || query.state_id;

    if (stateId) {
      return queryBuilder.andWhere('state_id', Number(stateId));
    }

    return queryBuilder;
  },
  extraCreateFields: resolveStateId,
  extraUpdateFields: resolveStateId,
  linkedChecks: [
    {
      table: 'corporate_cities',
      column: 'city_id',
      message: 'Cannot delete city linked to corporates',
    },
    {
      table: 'reels',
      column: 'city_id',
      whereNull: 'deleted_at',
      message: 'Cannot delete city linked to reels',
    },
  ],
});

async function listItems({ query }) {
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 10), 1);
  const search = String(query.search || '').trim().toLowerCase();
  const status = String(query.status || '').trim();
  const stateId = query.stateId || query.state_id;
  const offset = (page - 1) * limit;

  let baseQuery = db('cities as c')
    .leftJoin('states as s', 's.id', 'c.state_id')
    .whereNull('c.deleted_at');

  if (search) {
    baseQuery = baseQuery.andWhere(function () {
      this.whereRaw('LOWER(c.name) like ?', [`%${search}%`]).orWhereRaw(
        'LOWER(c.slug) like ?',
        [`%${search}%`]
      );
    });
  }

  if (status) {
    if (!['active', 'inactive'].includes(status)) {
      throw new AppError('Invalid status filter', 400);
    }
    baseQuery = baseQuery.andWhere('c.status', status);
  }

  if (stateId) {
    baseQuery = baseQuery.andWhere('c.state_id', Number(stateId));
  }

  const totalResult = await baseQuery.clone().count('* as count').first();
  const items = await baseQuery
    .clone()
    .select(
      'c.id',
      'c.state_id',
      's.name as state_name',
      'c.name',
      'c.slug',
      'c.description',
      'c.display_order',
      'c.status',
      'c.created_at',
      'c.updated_at'
    )
    .orderBy('c.display_order', 'asc')
    .orderBy('c.id', 'desc')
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
  const item = await db('cities as c')
    .leftJoin('states as s', 's.id', 'c.state_id')
    .select(
      'c.id',
      'c.state_id',
      's.name as state_name',
      'c.name',
      'c.slug',
      'c.description',
      'c.display_order',
      'c.status',
      'c.created_at',
      'c.updated_at'
    )
    .where('c.id', id)
    .whereNull('c.deleted_at')
    .first();

  if (!item) {
    throw new AppError('City not found', 404);
  }

  return item;
}

module.exports = {
  ...base,
  listItems,
  getById,
};
