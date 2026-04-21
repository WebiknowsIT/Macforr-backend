const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');

function normalizeName(value, label) {
  const name = String(value || '').trim();
  if (!name) {
    throw new AppError(`${label} is required`, 400);
  }
  return name;
}

async function getRoleById(roleId) {
  const role = await db('roles').where({ id: roleId }).first();
  if (!role) {
    throw new AppError('Role not found', 404);
  }
  return role;
}

async function listRoles() {
  return db('roles').select('id', 'name').orderBy('id', 'asc');
}

async function createRole(payload) {
  const name = normalizeName(payload.name, 'Role name');

  const exists = await db('roles').whereRaw('LOWER(name) = LOWER(?)', [name]).first();
  if (exists) {
    throw new AppError('Role name already exists', 409);
  }

  const created = await db('roles').insert({ name }).returning(['id', 'name']);
  return created[0];
}

async function updateRole(roleId, payload) {
  await getRoleById(roleId);
  const name = normalizeName(payload.name, 'Role name');

  const duplicate = await db('roles')
    .whereNot({ id: roleId })
    .whereRaw('LOWER(name) = LOWER(?)', [name])
    .first();
  if (duplicate) {
    throw new AppError('Role name already exists', 409);
  }

  const updated = await db('roles')
    .where({ id: roleId })
    .update({ name, updated_at: db.fn.now() })
    .returning(['id', 'name']);

  return updated[0];
}

async function listPermissions() {
  return db('permissions').select('id', 'name').orderBy('id', 'asc');
}

async function createPermission(payload) {
  const name = normalizeName(payload.name, 'Permission name');

  const exists = await db('permissions').whereRaw('LOWER(name) = LOWER(?)', [name]).first();
  if (exists) {
    throw new AppError('Permission name already exists', 409);
  }

  const created = await db('permissions').insert({ name }).returning(['id', 'name']);
  return created[0];
}

async function getRolePermissions(roleId) {
  await getRoleById(roleId);

  return db('role_permissions as rp')
    .join('permissions as p', 'p.id', 'rp.permission_id')
    .where('rp.role_id', roleId)
    .select('p.id', 'p.name')
    .orderBy('p.name', 'asc');
}

async function replaceRolePermissions(roleId, payload) {
  await getRoleById(roleId);

  const permissionNames = Array.isArray(payload.permissions) ? payload.permissions : null;
  if (!permissionNames) {
    throw new AppError('permissions must be an array', 400);
  }

  const normalizedNames = [...new Set(permissionNames.map((item) => normalizeName(item, 'Permission')))];

  const permissionRows = normalizedNames.length
    ? await db('permissions').whereIn('name', normalizedNames).select('id', 'name')
    : [];

  if (permissionRows.length !== normalizedNames.length) {
    throw new AppError('One or more permissions do not exist', 400);
  }

  await db.transaction(async (trx) => {
    await trx('role_permissions').where({ role_id: roleId }).del();

    if (permissionRows.length) {
      await trx('role_permissions').insert(
        permissionRows.map((row) => ({
          role_id: roleId,
          permission_id: row.id,
        }))
      );
    }
  });

  return getRolePermissions(roleId);
}

async function getUserPermissionOverrides(userId) {
  return db('user_permissions as up')
    .join('permissions as p', 'p.id', 'up.permission_id')
    .where('up.user_id', userId)
    .select('p.name as permission', 'up.type')
    .orderBy('p.name', 'asc');
}

async function replaceUserPermissionOverrides(userId, payload) {
  if (!Array.isArray(payload)) {
    throw new AppError('Body must be an array of permission overrides', 400);
  }

  const normalized = payload.map((item) => {
    if (!item || typeof item !== 'object') {
      throw new AppError('Each override must be an object', 400);
    }

    const permission = normalizeName(item.permission, 'Permission');
    const type = String(item.type || '').trim().toLowerCase();

    if (!['allow', 'deny'].includes(type)) {
      throw new AppError('type must be allow or deny', 400);
    }

    return { permission, type };
  });

  const uniqueByPermission = new Map();
  normalized.forEach((item) => uniqueByPermission.set(item.permission, item.type));
  const entries = [...uniqueByPermission.entries()].map(([permission, type]) => ({ permission, type }));

  const permissionNames = entries.map((item) => item.permission);
  const permissionRows = permissionNames.length
    ? await db('permissions').whereIn('name', permissionNames).select('id', 'name')
    : [];

  if (permissionRows.length !== permissionNames.length) {
    throw new AppError('One or more permissions do not exist', 400);
  }

  const permissionIdByName = new Map(permissionRows.map((row) => [row.name, row.id]));

  await db.transaction(async (trx) => {
    await trx('user_permissions').where({ user_id: userId }).del();

    if (entries.length) {
      await trx('user_permissions').insert(
        entries.map((entry) => ({
          user_id: userId,
          permission_id: permissionIdByName.get(entry.permission),
          type: entry.type,
        }))
      );
    }
  });

  return getUserPermissionOverrides(userId);
}

module.exports = {
  listRoles,
  createRole,
  updateRole,
  listPermissions,
  createPermission,
  getRolePermissions,
  replaceRolePermissions,
  getUserPermissionOverrides,
  replaceUserPermissionOverrides,
};
