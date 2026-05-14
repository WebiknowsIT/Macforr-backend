const bcrypt = require('bcrypt');
const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');
const { createAuditLog } = require('../../../shared/utils/auditLogger');

const SYSTEM_USER_ROLES = ['superadmin','admin', 'corporate_admin','investor_admin', 'support_manager'];

module.exports = {
  AppError,
  SYSTEM_USER_ROLES,
  bcrypt,
  createAuditLog,
  db,
};
