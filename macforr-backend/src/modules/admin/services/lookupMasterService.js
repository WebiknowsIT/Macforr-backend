const { slugify, uniqueSlug } = require('../../../shared/utils/slugify');
const { AppError, createAuditLog, db } = require('./shared');

function createLookupMasterService(config) {
  const {
    table,
    label,
    referenceType,
    selectFields = [
      'id',
      'name',
      'slug',
      'description',
      'display_order',
      'status',
      'created_at',
      'updated_at',
    ],
    extraCreateFields,
    extraUpdateFields,
    listSelect,
    optionsSelect = ['id', 'name', 'slug'],
    optionsFilter,
    linkedChecks = [],
  } = config;

  async function listItems({ query }) {
    const page = Math.max(Number(query.page || 1), 1);
    const limit = Math.max(Number(query.limit || 10), 1);
    const search = String(query.search || '').trim().toLowerCase();
    const status = String(query.status || '').trim();
    const offset = (page - 1) * limit;

    let baseQuery = db(table).whereNull('deleted_at');

    if (search) {
      baseQuery = baseQuery.andWhere(function () {
        this.whereRaw('LOWER(name) like ?', [`%${search}%`]).orWhereRaw(
          'LOWER(slug) like ?',
          [`%${search}%`]
        );
      });
    }

    if (status) {
      if (!['active', 'inactive'].includes(status)) {
        throw new AppError('Invalid status filter', 400);
      }
      baseQuery = baseQuery.andWhere('status', status);
    }

    if (typeof optionsFilter === 'function') {
      baseQuery = optionsFilter(baseQuery, query);
    }

    const totalResult = await baseQuery.clone().count('* as count').first();
    const items = await baseQuery
      .clone()
      .select(listSelect || selectFields)
      .orderBy('display_order', 'asc')
      .orderBy('id', 'desc')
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

  async function listActiveOptions(query = {}) {
    let q = db(table).whereNull('deleted_at').where('status', 'active');

    if (typeof optionsFilter === 'function') {
      q = optionsFilter(q, query);
    }

    return q
      .select(optionsSelect)
      .orderBy('display_order', 'asc')
      .orderBy('name', 'asc');
  }

  async function getById(id) {
    const item = await db(table).where({ id }).whereNull('deleted_at').first();

    if (!item) {
      throw new AppError(`${label} not found`, 404);
    }

    return item;
  }

  async function createItem({ payload, actor, context }) {
    const name = String(payload.name || '').trim();

    if (!name) {
      throw new AppError('name is required', 400);
    }

    const baseSlug = slugify(payload.slug || name);

    if (!baseSlug) {
      throw new AppError('Unable to generate slug from name', 400);
    }

    const slug = await uniqueSlug(db, table, baseSlug);
    const status = payload.status === 'inactive' ? 'inactive' : 'active';
    const insertData = {
      name,
      slug,
      description: payload.description ? String(payload.description).trim() : null,
      display_order: Number(payload.displayOrder || 0),
      status,
      created_by: actor.id,
      updated_by: actor.id,
    };

    if (typeof extraCreateFields === 'function') {
      Object.assign(insertData, await extraCreateFields(payload));
    }

    const [item] = await db(table)
      .insert(insertData)
      .returning(selectFields);

    await createAuditLog({
      userId: actor.id,
      userRole: actor.role,
      module: 'admin',
      action: 'create',
      status: 'success',
      referenceId: item.id,
      referenceType,
      newData: { name: item.name, slug: item.slug },
      meta: { stage: `${referenceType}_create` },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    return item;
  }

  async function updateItem({ id, payload, actor, context }) {
    const item = await getById(id);
    const name = payload.name !== undefined ? String(payload.name).trim() : item.name;

    if (!name) {
      throw new AppError('name cannot be empty', 400);
    }

    const updates = {
      name,
      updated_by: actor.id,
      updated_at: db.fn.now(),
    };

    if (payload.description !== undefined) {
      updates.description = payload.description
        ? String(payload.description).trim()
        : null;
    }

    if (payload.displayOrder !== undefined) {
      updates.display_order = Number(payload.displayOrder || 0);
    }

    if (payload.status !== undefined) {
      if (!['active', 'inactive'].includes(payload.status)) {
        throw new AppError('status must be active or inactive', 400);
      }
      updates.status = payload.status;
    }

    if (payload.slug !== undefined || payload.name !== undefined) {
      const baseSlug = slugify(payload.slug || name);
      updates.slug = await uniqueSlug(db, table, baseSlug, id);
    }

    if (typeof extraUpdateFields === 'function') {
      Object.assign(updates, await extraUpdateFields(payload, item));
    }

    const [updated] = await db(table).where({ id }).update(updates).returning(selectFields);

    await createAuditLog({
      userId: actor.id,
      userRole: actor.role,
      module: 'admin',
      action: 'update',
      status: 'success',
      referenceId: id,
      referenceType,
      newData: updates,
      meta: { stage: `${referenceType}_update` },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    return updated;
  }

  async function deleteItem({ id, actor, context }) {
    await getById(id);

    for (const check of linkedChecks) {
      let linkedQuery = db(check.table).where(check.column, id);

      if (check.whereNull) {
        linkedQuery = linkedQuery.whereNull(check.whereNull);
      }

      const linked = await linkedQuery.first();

      if (linked) {
        throw new AppError(check.message, 409);
      }
    }

    await db(table).where({ id }).update({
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
      referenceId: id,
      referenceType,
      meta: { stage: `${referenceType}_delete` },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });
  }

  return {
    listItems,
    listActiveOptions,
    getById,
    createItem,
    updateItem,
    deleteItem,
  };
}

async function resolveOptionalFk(table, id, label) {
  if (id === null || id === undefined || id === '') {
    return null;
  }

  const numericId = Number(id);

  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw new AppError(`Invalid ${label}`, 400);
  }

  const row = await db(table)
    .where({ id: numericId })
    .whereNull('deleted_at')
    .where('status', 'active')
    .first();

  if (!row) {
    throw new AppError(`${label} not found or inactive`, 400);
  }

  return numericId;
}

module.exports = {
  createLookupMasterService,
  resolveOptionalFk,
};
