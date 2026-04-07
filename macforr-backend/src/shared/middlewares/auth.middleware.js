const jwt = require('jsonwebtoken');
const AppError = require('../errors/AppError');
const db = require('../../config/db');

async function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new AppError('Authorization token is required', 401));
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET || process.env.JWT_SECRET);

    if (decoded.type !== 'access') {
      return next(new AppError('Invalid token', 401));
    }

    const user = await db('users')
      .select('id', 'role', 'status', 'token_version')
      .where({ id: decoded.id })
      .whereNull('deleted_at')
      .first();

    if (!user) {
      return next(new AppError('Invalid token', 401));
    }

    if (user.status && user.status !== 'active') {
      return next(new AppError('Invalid token', 401));
    }

    if (Number(decoded.tokenVersion || 0) !== Number(user.token_version || 0)) {
      return next(new AppError('Invalid token', 401));
    }

    req.user = decoded;
    req.token = token;
    return next();
  } catch (error) {
    return next(new AppError('Invalid or expired token', 401));
  }
}

module.exports = authMiddleware;
