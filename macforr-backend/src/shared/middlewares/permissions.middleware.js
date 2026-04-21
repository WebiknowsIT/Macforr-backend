const AppError = require('../errors/AppError');
const { getFinalPermissions } = require('../../modules/rbac/services/permission.service');

async function attachPermissions(req, res, next) {
  try {
    if (!req.user?.id) {
      return next(new AppError('Unauthorized', 401));
    }

    const permissions = await getFinalPermissions(req.user.id, req.user.role_id || null);
    req.permissions = permissions;
    return next();
  } catch (error) {
    return next(error);
  }
}

function can(...requiredPermissions) {
  return (req, res, next) => {
    if (!Array.isArray(req.permissions)) {
      return next(new AppError('Permissions not attached to request', 500));
    }

    const missing = requiredPermissions.filter((permission) => !req.permissions.includes(permission));
    if (missing.length) {
      return next(new AppError('Forbidden', 403));
    }

    return next();
  };
}

module.exports = {
  attachPermissions,
  can,
};
