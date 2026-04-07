const db = require('../../config/db');

async function createAuditLog({
  userId = null,
  userRole = 'system',
  module = 'system',
  action,
  referenceId = null,
  referenceType = null,
  status = 'success',
  oldData = null,
  newData = null,
  meta = null,
  ipAddress = null,
  userAgent = null,
}) {
  try {
    await db('audit_logs').insert({
      user_id: userId,
      user_role: userRole,
      module,
      action,
      reference_id: referenceId,
      reference_type: referenceType,
      status,
      old_data: oldData,
      new_data: newData,
      meta,
      ip_address: ipAddress,
      user_agent: userAgent,
    });
  } catch (error) {
    // Audit logging should not block the main auth flow.
    console.error('Failed to write audit log:', error.message);
  }
}

module.exports = {
  createAuditLog,
};
