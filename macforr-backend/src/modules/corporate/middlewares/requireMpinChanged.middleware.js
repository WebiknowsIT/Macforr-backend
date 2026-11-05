const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');

/** Admin-imported accounts must replace their temporary M-PIN before using the app. */
async function requireMpinChanged(req, res, next) {
  try {
    const user = await db('users').where({ id: req.user.id }).first('mpin_change_required');
    if (user?.mpin_change_required) {
      return next(new AppError('Please set a new M-PIN to continue', 403, null, 'MPIN_CHANGE_REQUIRED'));
    }
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = requireMpinChanged;
