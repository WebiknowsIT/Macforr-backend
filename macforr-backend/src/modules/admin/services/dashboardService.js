const { db, SYSTEM_USER_ROLES } = require('./shared');

async function getDashboard() {
  const [
    totalUsersResult,
    systemUsersResult,
    investorsResult,
    corporatesResult,
    activeUsersResult,
  ] = await Promise.all([
    db('users').whereNull('deleted_at').count('* as count').first(),
    db('users').whereIn('role', SYSTEM_USER_ROLES).whereNull('deleted_at').count('* as count').first(),
    db('investors').whereNull('deleted_at').count('* as count').first(),
    db('corporates').whereNull('deleted_at').count('* as count').first(),
    db('users').where({ status: 'active' }).whereNull('deleted_at').count('* as count').first(),
  ]);

  const recentUsers = await db('users')
    .select('id', 'name', 'email', 'phone', 'role', 'status', 'created_at')
    .whereNull('deleted_at')
    .orderBy('created_at', 'desc')
    .limit(5);

  return {
    counts: {
      totalUsers: Number(totalUsersResult.count || 0),
      systemUsers: Number(systemUsersResult.count || 0),
      investors: Number(investorsResult.count || 0),
      corporates: Number(corporatesResult.count || 0),
      activeUsers: Number(activeUsersResult.count || 0),
    },
    recentUsers,
  };
}

module.exports = {
  getDashboard,
};
