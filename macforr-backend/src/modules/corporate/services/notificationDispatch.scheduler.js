const notificationsService = require('./notifications.service');
const investorNotifications = require('../../investor/services/notifications.service');

const DEFAULT_INTERVAL_MS = 30 * 60 * 1000;
const MIN_INTERVAL_MS = 60 * 1000;

function startNotificationDispatchScheduler() {
  const flag = String(process.env.NOTIFICATION_DISPATCH || 'true').trim().toLowerCase();
  if (['0', 'false', 'no', 'off'].includes(flag)) {
    console.log('Notification dispatch scheduler: off');
    return;
  }

  const configured = Number(process.env.NOTIFICATION_DISPATCH_INTERVAL_MS || DEFAULT_INTERVAL_MS);
  const intervalMs = Number.isFinite(configured) && configured >= MIN_INTERVAL_MS
    ? configured
    : DEFAULT_INTERVAL_MS;

  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const data = await notificationsService.dispatchNotifications();
      const kycReminders = await investorNotifications.dispatchKycReminders();
      const created = data.created + kycReminders.length;
      if (created) {
        console.log(`Notification dispatch created ${created} reminder(s)`);
      }
    } catch (error) {
      console.error('Notification dispatch failed:', error.message);
    } finally {
      running = false;
    }
  };

  setTimeout(tick, 20 * 1000);
  setInterval(tick, intervalMs);
  console.log(`Notification dispatch scheduler: every ${Math.round(intervalMs / 60000)} minute(s)`);
}

module.exports = {
  startNotificationDispatchScheduler,
};
