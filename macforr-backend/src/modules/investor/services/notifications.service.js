const db = require('../../../config/db');
const pushService = require('../../../shared/services/push.service');

const KYC_KIND = 'kyc_pending_reminder';
const PURCHASE_KIND = 'unlisted_purchase_approved';
const SIGNUP_COMPLETED_STEP = 6;

function mapNotification(row) {
  const meta = row.meta && typeof row.meta === 'object' ? row.meta : {};
  return {
    id: String(row.id),
    type: row.type,
    kind: meta.kind || null,
    referenceId: row.reference_id != null ? String(row.reference_id) : null,
    title: row.title,
    message: row.message,
    isRead: Boolean(row.is_read),
    meta,
    createdAt: row.created_at,
  };
}

function rupee(value) {
  const amount = Number(value || 0);
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
}

async function createNotification({ userId, type, referenceId, title, message, kind, meta }) {
  if (!userId) return null;

  const inserted = await db('notifications')
    .insert({
      user_id: userId,
      type,
      reference_id: referenceId,
      title,
      message,
      is_read: false,
      is_sent: true,
      meta: { kind, ...(meta || {}) },
      created_at: db.fn.now(),
      updated_at: db.fn.now(),
    })
    .returning('*');

  const row = inserted?.[0] || null;
  if (!row) return null;

  pushService
    .notifyUser({
      userId,
      appType: 'investor',
      title,
      body: message,
      data: {
        kind,
        type,
        notificationId: String(row.id),
        referenceId: referenceId != null ? String(referenceId) : '',
        transactionId: meta && meta.transactionId != null ? String(meta.transactionId) : '',
      },
    })
    .catch((error) => {
      console.error('Push notification failed:', error.message);
    });

  return row;
}

async function notifyUnlistedPurchaseApproved(transaction) {
  if (!transaction?.user_id) return null;

  const share = transaction.unlisted_share_id
    ? await db('unlisted_shares').where({ id: transaction.unlisted_share_id }).first()
    : null;
  const shareName = share?.name || 'Unlisted share';
  const message = `Your ${shareName} purchase of ₹${rupee(transaction.amount)} is approved.`;

  const row = await createNotification({
    userId: transaction.user_id,
    type: 'transaction',
    referenceId: transaction.id,
    title: 'Purchase approved',
    message,
    kind: PURCHASE_KIND,
    meta: {
      transactionId: Number(transaction.id),
      unlistedShareId: transaction.unlisted_share_id ? Number(transaction.unlisted_share_id) : null,
    },
  });

  return row ? mapNotification(row) : null;
}

async function dispatchKycReminders() {
  const lastSent = db('notifications')
    .select('user_id')
    .max('created_at as last_sent')
    .whereNull('deleted_at')
    .whereRaw("meta->>'kind' = ?", [KYC_KIND])
    .groupBy('user_id')
    .as('n');

  const due = await db('investors as i')
    .join('users as u', 'u.id', 'i.user_id')
    .leftJoin(lastSent, 'n.user_id', 'i.user_id')
    .where('u.role', 'investor')
    .where('u.status', 'active')
    .whereNull('u.deleted_at')
    .whereNull('i.deleted_at')
    .where('i.signup_step', '>=', SIGNUP_COMPLETED_STEP)
    .where(function pendingKyc() {
      this.whereNull('i.kyc_status').orWhereNot('i.kyc_status', 'approved');
    })
    .where(function dueWindow() {
      this.where(function firstReminder() {
        this.whereNull('n.last_sent').andWhere(
          'i.created_at',
          '<=',
          db.raw("now() - interval '2 days'")
        );
      }).orWhere('n.last_sent', '<=', db.raw("now() - interval '2 days'"));
    })
    .select('i.id as investor_id', 'i.user_id');

  const created = [];
  for (const row of due) {
    const saved = await createNotification({
      userId: row.user_id,
      type: 'system',
      referenceId: row.investor_id,
      title: 'Complete your KYC',
      message: 'Your KYC is still pending. Complete it to continue investing.',
      kind: KYC_KIND,
      meta: { investorId: Number(row.investor_id) },
    });
    if (saved) created.push(mapNotification(saved));
  }

  return created;
}

async function listMyNotifications({ userId }) {
  const rows = await db('notifications')
    .where({ user_id: userId })
    .whereNull('deleted_at')
    .orderBy('id', 'desc')
    .limit(50);

  return {
    items: rows.map(mapNotification),
  };
}

module.exports = {
  notifyUnlistedPurchaseApproved,
  dispatchKycReminders,
  listMyNotifications,
};
