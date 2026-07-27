const { AppError, createAuditLog, db } = require('./shared');

const SERVICE_STATUSES = ['active', 'inactive', 'deleted'];

async function listServices({ query }) {
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 10), 1);

  const search = String(query.search || '').trim().toLowerCase();
  const userType = String(query.user_type || '').trim();
  const status = String(query.status || '').trim();

  const offset = (page - 1) * limit;

  let baseQuery = db('services as s')
    .leftJoin('users as u1', 'u1.id', 's.created_by')
    .leftJoin('users as u2', 'u2.id', 's.updated_by')
    .whereNull('s.deleted_at');

  // Search by service name
  if (search) {
    baseQuery = baseQuery.andWhere(function () {
      this.whereRaw('LOWER(s.name) LIKE ?', [`%${search}%`]);
    });
  }

  // Filter by user type
  if (userType) {
    if (!['investor', 'corporate'].includes(userType)) {
      throw new AppError(
        'user_type must be investor or corporate',
        400
      );
    }

    baseQuery = baseQuery.andWhere('s.user_type', userType);
  }

  // Filter by status
  if (status) {
    if (!SERVICE_STATUSES.includes(status)) {
      throw new AppError(
        'status must be active, inactive, or deleted',
        400
      );
    }

    baseQuery = baseQuery.andWhere('s.status', status);
  }

  const totalResult = await baseQuery
    .clone()
    .count('s.id as count')
    .first();

  const rows = await baseQuery
    .clone()
    .select(
      's.id',
      's.user_type',
      's.name',
      's.is_enabled',
      's.config',
      's.status',
      's.created_by',
      'u1.name as creator_name',
      's.updated_by',
      'u2.name as updater_name',
      's.created_at',
      's.updated_at'
    )
    .orderBy('s.id', 'desc')
    .limit(limit)
    .offset(offset);

  return {
    statuses: SERVICE_STATUSES,

    items: rows.map((row) => ({
      id: row.id,
      userType: row.user_type,
      name: row.name,
      isEnabled: row.is_enabled,
      config: row.config,
      status: row.status,
      createdBy: row.created_by,
      creatorName: row.creator_name,
      updatedBy: row.updated_by,
      updaterName: row.updater_name,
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

async function getServiceById(serviceId) {
  const row = await db('services as s')
    .leftJoin('users as u1', 'u1.id', 's.created_by')
    .leftJoin('users as u2', 'u2.id', 's.updated_by')
    .select(
      's.id',
      's.user_type',
      's.name',
      's.is_enabled',
      's.config',
      's.status',
      's.created_by',
      'u1.name as creator_name',
      's.updated_by',
      'u2.name as updater_name',
      's.created_at',
      's.updated_at'
    )
    .where('s.id', serviceId)
    .whereNull('s.deleted_at')
    .first();

  if (!row) {
    throw new AppError('Service not found', 404);
  }

  return {
    id: row.id,
    userType: row.user_type,
    name: row.name,
    isEnabled: row.is_enabled,
    config: row.config,
    status: row.status,
    createdBy: row.created_by,
    creatorName: row.creator_name,
    updatedBy: row.updated_by,
    updaterName: row.updater_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function updateServiceStatus({
  serviceId,
  payload,
  actor,
  context,
}) {
  const service = await getServiceById(serviceId);

  const status = String(payload.status || '').trim();

  if (!status) {
    throw new AppError('status is required', 400);
  }

  if (!SERVICE_STATUSES.includes(status)) {
    throw new AppError(
      'status must be active, inactive, or deleted',
      400
    );
  }

  const updates = {
    status,
    updated_by: actor.id,
    updated_at: db.fn.now(),
  };

  await db('services')
    .where({ id: serviceId })
    .update(updates);

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'admin',
    action: 'update',
    status: 'success',
    referenceId: serviceId,
    referenceType: 'service',
    oldData: {
      status: service.status,
    },
    newData: {
      status,
    },
    meta: {
      stage: 'service_status_update',
    },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return getServiceById(serviceId);
}

module.exports = {
  SERVICE_STATUSES,
  listServices,
  getServiceById,
  updateServiceStatus,
};