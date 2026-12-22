const ActivityLog = require('../models/ActivityLog');

async function recordActivity({
  userId = null,
  action,
  entityType,
  entityId = '',
  details = {},
  severity = 'Info',
}) {
  try {
    return await ActivityLog.create({
      userId,
      action,
      entityType,
      entityId: entityId ? String(entityId) : '',
      details,
      severity,
    });
  } catch {
    // Audit logging should never crash the primary user action
    return null;
  }
}

module.exports = {
  recordActivity,
};
