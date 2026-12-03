const AppError = require('../errors/AppError');
const { logError } = require('../utils/errorLogger');
const { randomUUID } = require('crypto');

function sanitizeBody(body = {}) {
  const clone = { ...body };

  if ('password' in clone) {
    clone.password = '[REDACTED]';
  }

  if ('otp' in clone) {
    clone.otp = '[REDACTED]';
  }

  return clone;
}

function sanitizeHeaders(headers = {}) {
  const sanitized = { ...headers };

  if ('authorization' in sanitized) {
    sanitized.authorization = '[REDACTED]';
  }

  return sanitized;
}

function errorMiddleware(error, req, res, next) {
  const appError =
    error instanceof AppError
      ? error
      : new AppError('Internal server error', 500);

  const requestId = req.requestId || randomUUID();
  req.requestId = requestId;

  logError(error, {
    requestId,
    statusCode: appError.statusCode,
    method: req.method,
    url: req.originalUrl,
    ip: req.ip,
    userAgent: req.get('user-agent') || null,
    body: sanitizeBody(req.body),
    params: req.params,
    query: req.query,
    headers: sanitizeHeaders(req.headers),
    user: req.user
      ? {
          id: req.user.id || null,
          role: req.user.role || null,
        }
      : null,
  });

  const payload = {
    success: false,
    message: appError.message,
    data: appError.details != null ? appError.details : [],
  };
  if (appError.code) {
    payload.code = appError.code;
  }

  res.status(appError.statusCode).json(payload);
}

module.exports = errorMiddleware;
