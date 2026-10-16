const db = require('../../../config/db');
const pushService = require('../../../shared/services/push.service');

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const KINDS = {
  REEL_1_DAY: 'reel_expires_1_day',
  REEL_1_HOUR: 'reel_expires_1_hour',
  COMMUNITY_ANNOUNCEMENT: 'community_announcement',
};

function endOfIstDay(value) {
  if (!value) return null;
  const text =
    value instanceof Date && !Number.isNaN(value.getTime())
      ? value.toISOString().slice(0, 10)
      : String(value).trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const endsAt = new Date(`${text}T23:59:59.999+05:30`);
  return Number.isNaN(endsAt.getTime()) ? null : endsAt;
}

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

async function alreadySent({ userId, referenceId, kind }) {
  const existing = await db('notifications')
    .where({ user_id: userId, reference_id: referenceId })
    .whereNull('deleted_at')
    .whereRaw("meta->>'kind' = ?", [kind])
    .first();
  return Boolean(existing);
}

async function insertNotification({ userId, type, referenceId, title, message, kind, meta }) {
  if (!userId) return null;
  if (await alreadySent({ userId, referenceId, kind })) return null;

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
  if (row) {
    pushService
      .notifyUser({
        userId,
        appType: 'corporate',
        title,
        body: message,
        data: {
          kind,
          type,
          notificationId: String(row.id),
          referenceId: referenceId != null ? String(referenceId) : '',
          reelId: meta && meta.reelId != null ? String(meta.reelId) : '',
          announcementId: meta && meta.announcementId != null ? String(meta.announcementId) : '',
        },
      })
      .catch((error) => {
        console.error('Push notification failed:', error.message);
      });
  }

  return row;
}

async function dispatchReelExpiryReminders() {
  const rows = await db('reels as r')
    .join('corporates as c', 'c.id', 'r.corporate_id')
    .where('r.status', 'active')
    .whereNull('r.deleted_at')
    .whereNull('c.deleted_at')
    .whereNotNull('r.ends_on')
    .whereNotNull('c.user_id')
    .andWhere(function dueAds() {
      this.where(function paidPublic() {
        this.where('r.payment_status', 'paid').andWhere(function publicScope() {
          this.whereNull('r.visibility_scope').orWhere('r.visibility_scope', 'public');
        });
      }).orWhere('r.visibility_scope', 'community');
    })
    .select(
      'r.id',
      'r.description',
      'r.ends_on',
      'c.user_id',
      'c.company_name'
    );

  const created = [];
  const now = Date.now();

  for (const row of rows) {
    const endsAt = endOfIstDay(row.ends_on);
    if (!endsAt) continue;
    const remaining = endsAt.getTime() - now;
    if (remaining <= 0) continue;

    const kind = remaining <= HOUR_MS ? KINDS.REEL_1_HOUR : remaining <= DAY_MS ? KINDS.REEL_1_DAY : null;
    if (!kind) continue;

    const label = String(row.company_name || row.description || 'Your ad').trim();
    const windowLabel = kind === KINDS.REEL_1_HOUR ? 'less than 1 hour' : 'less than 1 day';
    const saved = await insertNotification({
      userId: row.user_id,
      type: 'system',
      referenceId: row.id,
      title: 'Ad ending soon',
      message: `${label} ends in ${windowLabel}.`,
      kind,
      meta: {
        reelId: Number(row.id),
        endsOn: String(row.ends_on).slice(0, 10),
      },
    });
    if (saved) created.push(mapNotification(saved));
  }

  return created;
}

async function notifyCommunityAnnouncement({ corporate, announcement }) {
  if (!corporate?.id || !announcement?.id) return [];

  const memberships = await db('networking_community_members')
    .where({ corporate_id: corporate.id })
    .whereNull('deleted_at')
    .select('community_id');
  const communityIds = memberships.map((row) => Number(row.community_id)).filter(Boolean);
  if (!communityIds.length) return [];

  const communities = await db('networking_communities')
    .whereIn('id', communityIds)
    .whereNull('deleted_at')
    .select('id', 'name');
  const communityName = communities.map((row) => row.name).filter(Boolean).join(', ') || 'your community';

  const members = await db('networking_community_members as m')
    .join('corporates as c', 'c.id', 'm.corporate_id')
    .whereIn('m.community_id', communityIds)
    .whereNull('m.deleted_at')
    .whereNull('c.deleted_at')
    .whereNot('m.corporate_id', corporate.id)
    .whereNotNull('c.user_id')
    .distinct('c.user_id');

  const companyName = corporate.company_name || 'A company';
  const titleText = announcement.title || 'New announcement';
  const created = [];

  for (const member of members) {
    const saved = await insertNotification({
      userId: member.user_id,
      type: 'announcement',
      referenceId: announcement.id,
      title: 'New community announcement',
      message: `${companyName} posted "${titleText}" in ${communityName}.`,
      kind: KINDS.COMMUNITY_ANNOUNCEMENT,
      meta: {
        announcementId: Number(announcement.id),
        corporateId: Number(corporate.id),
        communityIds,
      },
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

async function dispatchNotifications() {
  const reelReminders = await dispatchReelExpiryReminders();
  return {
    created: reelReminders.length,
    items: reelReminders,
  };
}

module.exports = {
  KINDS,
  dispatchNotifications,
  notifyCommunityAnnouncement,
  listMyNotifications,
};
