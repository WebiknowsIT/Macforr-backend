const AppError = require('../../../shared/errors/AppError');
const asyncHandler = require('../../../shared/utils/asyncHandler');

function buildRequestContext(req) {
  return {
    ipAddress: req.ip,
    userAgent: req.get('user-agent') || null,
  };
}

function parseId(value, label) {
  const id = Number(value);

  if (!id) {
    throw new AppError(`Valid ${label} is required`, 400);
  }

  return id;
}

module.exports = {
  asyncHandler,
  buildRequestContext,
  parseId,
};
