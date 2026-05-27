const { slugify, uniqueSlug } = require('../../../shared/utils/slugify');
const { AppError, createAuditLog, db } = require('./shared');

async function listSectors({ query }) {
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 10), 1);
  const search = String(query.search || '').trim().toLowerCase();
  const status = String(query.status || '').trim();
  const offset = (page - 1) * limit;

  let baseQuery = db('sectors').whereNull('deleted_at');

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

  const totalResult = await baseQuery.clone().count('* as count').first();
  const items = await baseQuery
    .clone()
    .select(
      'id',
      'name',
      'slug',
      'description',
      'icon_url',
      'display_order',
      'status',
      'created_at',
      'updated_at'
    )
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

async function listActiveSectors() {
  return db('sectors')
    .whereNull('deleted_at')
    .where('status', 'active')
    .select('id', 'name', 'slug')
    .orderBy('display_order', 'asc')
    .orderBy('name', 'asc');
}

async function getSectorById(sectorId) {
  const sector = await db('sectors')
    .where({ id: sectorId })
    .whereNull('deleted_at')
    .first();

  if (!sector) {
    throw new AppError('Sector not found', 404);
  }

  return sector;
}

async function addSector({ payload, actor, context }) {
  const name = String(payload.name || '').trim();

  if (!name) {
    throw new AppError('name is required', 400);
  }

  const baseSlug = slugify(payload.slug || name);

  if (!baseSlug) {
    throw new AppError('Unable to generate slug from name', 400);
  }

  const slug = await uniqueSlug(db, 'sectors', baseSlug);
  const status = payload.status === 'inactive' ? 'inactive' : 'active';

  const [sector] = await db('sectors')
    .insert({
      name,
      slug,
      description: payload.description ? String(payload.description).trim() : null,
      icon_url: payload.iconUrl ? String(payload.iconUrl).trim() : null,
      display_order: Number(payload.displayOrder || 0),
      status,
      created_by: actor.id,
      updated_by: actor.id,
    })
    .returning([
      'id',
      'name',
      'slug',
      'description',
      'icon_url',
      'display_order',
      'status',
      'created_at',
    ]);

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'admin',
    action: 'create',
    status: 'success',
    referenceId: sector.id,
    referenceType: 'sector',
    newData: { name: sector.name, slug: sector.slug },
    meta: { stage: 'sector_create' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return sector;
}

async function updateSector({ sectorId, payload, actor, context }) {
  const sector = await getSectorById(sectorId);
  const name = payload.name !== undefined ? String(payload.name).trim() : sector.name;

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

  if (payload.iconUrl !== undefined) {
    updates.icon_url = payload.iconUrl ? String(payload.iconUrl).trim() : null;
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
    updates.slug = await uniqueSlug(db, 'sectors', baseSlug, sectorId);
  }

  const [updated] = await db('sectors')
    .where({ id: sectorId })
    .update(updates)
    .returning([
      'id',
      'name',
      'slug',
      'description',
      'icon_url',
      'display_order',
      'status',
      'updated_at',
    ]);

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'admin',
    action: 'update',
    status: 'success',
    referenceId: sectorId,
    referenceType: 'sector',
    newData: updates,
    meta: { stage: 'sector_update' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return updated;
}

async function deleteSector({ sectorId, actor, context }) {
  await getSectorById(sectorId);

  const linkedCompany = await db('unlisted_companies')
    .where({ sector_id: sectorId })
    .whereNull('deleted_at')
    .first();

  if (linkedCompany) {
    throw new AppError('Cannot delete sector linked to companies', 409);
  }

  await db('sectors').where({ id: sectorId }).update({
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
    referenceId: sectorId,
    referenceType: 'sector',
    meta: { stage: 'sector_delete' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });
}

module.exports = {
  addSector,
  deleteSector,
  getSectorById,
  listActiveSectors,
  listSectors,
  updateSector,
};
