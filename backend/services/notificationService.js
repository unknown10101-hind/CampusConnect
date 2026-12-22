const Notification = require('../models/Notification');

async function createNotification({
  recipientId,
  type = 'system',
  title,
  message,
  relatedReportId = null,
  relatedMatchId = null,
}) {
  if (!recipientId) return null;
  return Notification.create({
    recipientId,
    type,
    title,
    message,
    relatedReportId,
    relatedMatchId,
    isRead: false,
  });
}

module.exports = {
  createNotification,
};
