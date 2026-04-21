const db = require('../../../config/db');

async function resolveUserRoleId(userId, fallbackRoleId = null) {
  if (fallbackRoleId) {
    return Number(fallbackRoleId);
  }

  const row = await db('users as u')
    .leftJoin('roles as r', 'r.name', 'u.role')
    .where('u.id', userId)
    .select('r.id as role_id')
    .first();

  return row?.role_id ? Number(row.role_id) : null;
}

async function getFinalPermissions(userId, roleId = null) {
  const resolvedRoleId = await resolveUserRoleId(userId, roleId);

  const rolePermissions = resolvedRoleId
    ? await db('role_permissions as rp')
        .join('permissions as p', 'p.id', 'rp.permission_id')
        .where('rp.role_id', resolvedRoleId)
        .select('p.name')
    : [];

  const userOverrides = await db('user_permissions as up')
    .join('permissions as p', 'p.id', 'up.permission_id')
    .where('up.user_id', userId)
    .select('p.name', 'up.type');

  const allowed = new Set(rolePermissions.map((item) => item.name));

  userOverrides.forEach((item) => {
    if (item.type === 'allow') {
      allowed.add(item.name);
      return;
    }

    if (item.type === 'deny') {
      allowed.delete(item.name);
    }
  });

  return [...allowed];
}

module.exports = {
  getFinalPermissions,
};
