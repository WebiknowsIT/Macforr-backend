const AppError = require('../../../shared/errors/AppError');

const STATUS_VALUES = new Set(['all', 'active', 'action_required', 'completed', 'pending', 'in_review', 'approved', 'fulfilled', 'assigned']);
const SERVICE_TYPE_VALUES = new Set(['all', 'loan', 'loans', 'card', 'cards', 'corporate_card', 'corporate_cards']);
const SORT_VALUES = new Set(['newest', 'oldest', 'recent']);
const DOCUMENT_KEY_PATTERN = /^[a-z0-9_]{2,100}$/i;
const ORDER_KEY_PATTERN = /^(loan|corporate_card)-(\d+)$/i;

function parsePositiveInt(value, { name, defaultValue, min = 1, max = 100 }) {
  if (value == null || value === '') return defaultValue;
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new AppError(`${name} must be an integer between ${min} and ${max}`, 400);
  }
  return n;
}

function validateListOrdersQuery(req, _res, next) {
  try {
    const status = String(req.query.status || req.query.bucket || 'all').trim().toLowerCase();
    const serviceType = String(req.query.serviceType || req.query.type || 'all').trim().toLowerCase();
    const sort = String(req.query.sort || 'newest').trim().toLowerCase();
    const search = String(req.query.search || '').trim();

    if (!STATUS_VALUES.has(status)) {
      throw new AppError(
        `status must be one of: all, active, action_required, completed`,
        400
      );
    }
    if (!SERVICE_TYPE_VALUES.has(serviceType)) {
      throw new AppError(`serviceType must be one of: all, loan, corporate_card`, 400);
    }
    if (!SORT_VALUES.has(sort)) {
      throw new AppError(`sort must be newest or oldest`, 400);
    }
    if (search.length > 120) {
      throw new AppError('search must be at most 120 characters', 400);
    }

    req.query.status = status === 'pending' || status === 'in_review' ? status : status;
    req.query.serviceType = serviceType;
    req.query.sort = sort === 'recent' ? 'newest' : sort;
    req.query.search = search;
    req.query.page = parsePositiveInt(req.query.page, {
      name: 'page',
      defaultValue: 1,
      min: 1,
      max: 10000,
    });
    req.query.limit = parsePositiveInt(req.query.limit, {
      name: 'limit',
      defaultValue: 20,
      min: 1,
      max: 100,
    });

    return next();
  } catch (error) {
    return next(error);
  }
}

function validateOrderParams(req, _res, next) {
  try {
    if (req.params.orderKey) {
      if (!ORDER_KEY_PATTERN.test(String(req.params.orderKey))) {
        throw new AppError('orderKey must be loan-{id} or corporate_card-{id}', 400);
      }
      return next();
    }

    const serviceType = String(req.params.serviceType || '').trim().toLowerCase();
    const id = Number(req.params.id);

    if (!['loan', 'loans', 'card', 'cards', 'corporate_card', 'corporate_cards'].includes(serviceType)) {
      throw new AppError('serviceType must be loan or corporate_card', 400);
    }
    if (!Number.isInteger(id) || id < 1) {
      throw new AppError('id must be a positive integer', 400);
    }

    req.params.serviceType = serviceType;
    req.params.id = String(id);
    return next();
  } catch (error) {
    return next(error);
  }
}

function validateUploadDocument(req, _res, next) {
  try {
    const documentKey = String(req.body.documentKey || req.body.key || '').trim();
    if (!documentKey) {
      throw new AppError('documentKey is required', 400);
    }
    if (!DOCUMENT_KEY_PATTERN.test(documentKey)) {
      throw new AppError(
        'documentKey must be 2–100 chars (letters, numbers, underscore)',
        400
      );
    }
    if (!req.file) {
      throw new AppError('file (PDF) is required', 400);
    }
    req.body.documentKey = documentKey;
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  validateListOrdersQuery,
  validateOrderParams,
  validateUploadDocument,
};
