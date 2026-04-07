const { AppError, SYSTEM_USER_ROLES, bcrypt, createAuditLog, db } = require('./shared');

async function addSystemUser({ payload, actor, context }) {
  const { name, email, phone, password, role } = payload;

  if (!name || !email || !phone || !password || !role) {
    throw new AppError('name, email, phone, password and role are required', 400);
  }

  if (!SYSTEM_USER_ROLES.includes(role)) {
    throw new AppError('role must be superadmin, admin or support_manager', 400);
  }

  const existingUser = await db('users')
    .where('email', String(email).trim().toLowerCase())
    .orWhere('phone', String(phone).trim())
    .whereNull('deleted_at')
    .first();

  if (existingUser) {
    throw new AppError('User already exists with this email or phone', 409);
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const insertedUsers = await db('users')
    .insert({
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      phone: String(phone).trim(),
      password: hashedPassword,
      role,
      status: 'active',
      created_by: actor.id,
      updated_by: actor.id,
    })
    .returning(['id', 'name', 'email', 'phone', 'role', 'status', 'created_at']);

  const user = insertedUsers[0];

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'admin',
    action: 'create',
    status: 'success',
    referenceId: user.id,
    referenceType: 'user',
    newData: { role: user.role, email: user.email, phone: user.phone },
    meta: { stage: 'system_user_create' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return user;
}

async function listSystemUsers({ query }) {
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 10), 1);
  const search = String(query.search || '').trim().toLowerCase();
  const role = String(query.role || '').trim();
  const dateFrom = String(query.dateFrom || '').trim();
  const dateTo = String(query.dateTo || '').trim();
  const offset = (page - 1) * limit;

  let baseQuery = db('users')
    .whereIn('role', SYSTEM_USER_ROLES)
    .whereNull('deleted_at');

  if (search) {
    baseQuery = baseQuery.andWhere(function () {
      this.whereRaw('LOWER(name) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(email) like ?', [`%${search}%`])
        .orWhere('phone', 'like', `%${search}%`)
        .orWhereRaw('LOWER(role) like ?', [`%${search}%`]);
    });
  }

  if (role) {
    if (!SYSTEM_USER_ROLES.includes(role)) {
      throw new AppError('Invalid role filter', 400);
    }

    baseQuery = baseQuery.andWhere('role', role);
  }

  if (dateFrom) {
    baseQuery = baseQuery.andWhere('created_at', '>=', new Date(`${dateFrom}T00:00:00`));
  }

  if (dateTo) {
    baseQuery = baseQuery.andWhere('created_at', '<=', new Date(`${dateTo}T23:59:59.999`));
  }

  const totalResult = await baseQuery.clone().count('* as count').first();
  const items = await baseQuery
    .clone()
    .select('id', 'name', 'email', 'phone', 'role', 'status', 'created_at', 'updated_at')
    .orderBy('id', 'desc')
    .limit(limit)
    .offset(offset);

  return {
    roles: SYSTEM_USER_ROLES,
    filters: {
      search,
      role: role || null,
      dateFrom: dateFrom || null,
      dateTo: dateTo || null,
    },
    items,
    pagination: {
      page,
      limit,
      total: Number(totalResult.count || 0),
    },
  };
}

async function getSystemUserDetails(userId) {
  const user = await db('users')
    .select('id', 'name', 'email', 'phone', 'role', 'status', 'created_at', 'updated_at')
    .where({ id: userId })
    .whereIn('role', SYSTEM_USER_ROLES)
    .whereNull('deleted_at')
    .first();

  if (!user) {
    throw new AppError('System user not found', 404);
  }

  return {
    roles: SYSTEM_USER_ROLES,
    user,
  };
}

async function updateSystemUser({ userId, payload, actor, context }) {
  const existingUser = await db('users')
    .where({ id: userId })
    .whereIn('role', SYSTEM_USER_ROLES)
    .whereNull('deleted_at')
    .first();

  if (!existingUser) {
    throw new AppError('System user not found', 404);
  }

  const updates = {};

  if (payload.name !== undefined) updates.name = String(payload.name).trim();
  if (payload.email !== undefined) updates.email = String(payload.email).trim().toLowerCase();
  if (payload.phone !== undefined) updates.phone = String(payload.phone).trim();

  if (payload.role !== undefined) {
    if (!SYSTEM_USER_ROLES.includes(payload.role)) {
      throw new AppError('role must be superadmin, admin or support_manager', 400);
    }
    updates.role = payload.role;
  }

  if (payload.status !== undefined) {
    const allowedStatuses = ['active', 'inactive', 'blocked', 'pending'];
    if (!allowedStatuses.includes(payload.status)) {
      throw new AppError('Invalid status value', 400);
    }
    updates.status = payload.status;
  }

  if (payload.password !== undefined) {
    updates.password = await bcrypt.hash(String(payload.password), 10);
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError('At least one field is required to update', 400);
  }

  if (updates.email || updates.phone) {
    const duplicateUser = await db('users')
      .whereNot({ id: userId })
      .where(function () {
        if (updates.email) this.orWhere('email', updates.email);
        if (updates.phone) this.orWhere('phone', updates.phone);
      })
      .whereNull('deleted_at')
      .first();

    if (duplicateUser) {
      throw new AppError('Another user already exists with this email or phone', 409);
    }
  }

  updates.updated_by = actor.id;
  updates.updated_at = db.fn.now();

  const updatedUsers = await db('users')
    .where({ id: userId })
    .update(updates)
    .returning(['id', 'name', 'email', 'phone', 'role', 'status', 'created_at', 'updated_at']);

  const updatedUser = updatedUsers[0];

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'admin',
    action: 'update',
    status: 'success',
    referenceId: updatedUser.id,
    referenceType: 'user',
    oldData: {
      name: existingUser.name,
      email: existingUser.email,
      phone: existingUser.phone,
      role: existingUser.role,
      status: existingUser.status,
    },
    newData: {
      name: updatedUser.name,
      email: updatedUser.email,
      phone: updatedUser.phone,
      role: updatedUser.role,
      status: updatedUser.status,
    },
    meta: { stage: 'system_user_update' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return updatedUser;
}

async function deleteSystemUser({ userId, actor, context }) {
  const existingUser = await db('users')
    .where({ id: userId })
    .whereIn('role', SYSTEM_USER_ROLES)
    .whereNull('deleted_at')
    .first();

  if (!existingUser) {
    throw new AppError('System user not found', 404);
  }

  if (existingUser.id === actor.id) {
    throw new AppError('You cannot delete your own account', 400);
  }

  await db('users')
    .where({ id: userId })
    .update({
      deleted_at: db.fn.now(),
      updated_by: actor.id,
      updated_at: db.fn.now(),
      status: 'inactive',
    });

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'admin',
    action: 'delete',
    status: 'success',
    referenceId: existingUser.id,
    referenceType: 'user',
    oldData: {
      name: existingUser.name,
      email: existingUser.email,
      phone: existingUser.phone,
      role: existingUser.role,
      status: existingUser.status,
    },
    meta: { stage: 'system_user_delete' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });
}

module.exports = {
  addSystemUser,
  deleteSystemUser,
  getSystemUserDetails,
  listSystemUsers,
  updateSystemUser,
};
