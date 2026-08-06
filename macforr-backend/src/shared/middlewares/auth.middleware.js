const jwt = require('jsonwebtoken');
const AppError = require('../errors/AppError');
const db = require('../../config/db');

/**
 * Prefer Authorization Bearer; fall back to admin_access_token cookie.
 * Needed when /api/admin is routed straight to Express (bypassing Next BFF).
 */
function extractAccessToken(req) {
  const authHeader = req.headers.authorization;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }

  const cookieHeader = String(req.headers.cookie || '');
  if (!cookieHeader) return null;

  const match = cookieHeader.match(/(?:^|;\s*)admin_access_token=([^;]*)/);
  if (!match) return null;

  try {
    return decodeURIComponent(match[1].trim());
  } catch {
    return match[1].trim() || null;
  }
}

async function authMiddleware(req, res, next) {
  const token = extractAccessToken(req);

  if (!token) {
    return next(new AppError('Authorization token is required', 401));
  }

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
