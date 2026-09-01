const AppError = require('../errors/AppError');

/**
 * Indian PAN 4th character = holder type.
 * P = Individual (Person); C = Company; others = non-individual entities.
 */
const PAN_CATEGORY_BY_CODE = {
  P: 'person',
  C: 'company',
  H: 'huf',
  F: 'firm',
  A: 'aop',
  T: 'trust',
  B: 'boi',
  L: 'local_authority',
  J: 'artificial_juridical_person',
  G: 'government',
};

function normalizePan(pan) {
  return String(pan || '').trim().toUpperCase();
}

function validatePan(pan) {
  const normalized = normalizePan(pan);

  if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(normalized)) {
    throw new AppError('Invalid PAN format', 400);
  }

  return normalized;
}

function resolvePanEntity(pan) {
  const normalized = validatePan(pan);
  const code = normalized.charAt(3);
  const panCategory = PAN_CATEGORY_BY_CODE[code] || 'other';
  const panType = code === 'P' ? 'individual' : 'company';

  return {
    pan: normalized,
    panType,
    panCategory,
    panHolderCode: code,
    nextFlow: panType,
  };
}

function resolvePanTypeFromCategory(category) {
  const normalized = String(category || '').trim().toLowerCase();

  if (normalized === 'individual' || normalized === 'person') {
    return {
      panType: 'individual',
      panCategory: 'person',
    };
  }

  if (normalized === 'company') {
    return {
      panType: 'company',
      panCategory: 'company',
    };
  }

  return {
    panType: 'company',
    panCategory: PAN_CATEGORY_BY_CODE[normalized.toUpperCase()] || 'other',
  };
}

module.exports = {
  PAN_CATEGORY_BY_CODE,
  normalizePan,
  validatePan,
  resolvePanEntity,
  resolvePanTypeFromCategory,
};
