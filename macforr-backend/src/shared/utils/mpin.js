const AppError = require('../errors/AppError');

const MPIN_LENGTH = 4;

function normalizeMpin(mpin) {
  return String(mpin || '').trim();
}

function validateMpin(mpin) {
  const normalized = normalizeMpin(mpin);

  if (!/^\d{4}$/.test(normalized)) {
    throw new AppError('M-PIN must be exactly 4 digits', 400);
  }

  return normalized;
}

function validateMpinPair(mpin, confirmMpin) {
  const normalizedMpin = validateMpin(mpin);
  const normalizedConfirm = validateMpin(confirmMpin);

  if (normalizedMpin !== normalizedConfirm) {
    throw new AppError('M-PIN and confirmation do not match', 400);
  }

  return normalizedMpin;
}

module.exports = {
  MPIN_LENGTH,
  normalizeMpin,
  validateMpin,
  validateMpinPair,
};
