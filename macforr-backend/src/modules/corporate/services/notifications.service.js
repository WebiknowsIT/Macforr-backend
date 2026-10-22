const db = require('../../../config/db');
const pushService = require('../../../shared/services/push.service');
const { mapNotification } = require('../../../shared/services/notificationInbox.service');

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const KINDS = {
  REEL_1_DAY: 'reel_expires_1_day',
  REEL_1_HOUR: 'reel_expires_1_hour',
  COMMUNITY_ANNOUNCEMENT: 'community_announcement',
  NEW_REEL_IN_CATEGORY: 'new_reel_in_category',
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
          communityId: meta && meta.communityId != null ? String(meta.communityId) : '',
          postId: meta && meta.postId != null ? String(meta.postId) : '',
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

function postPreview(message) {
  const text = String(message || '').replace(/\s+/g, ' ').trim();
  if (!text) return null;
  return text.length > 80 ? `${text.slice(0, 77)}...` : text;
}

async function notifyCommunityPost({ corporate, community, post }) {
  if (!corporate?.id || !community?.id || !post?.id) return [];

  const members = await db('networking_community_members as m')
    .join('corporates as c', 'c.id', 'm.corporate_id')
    .where('m.community_id', community.id)
    .whereNull('m.deleted_at')
    .whereNull('c.deleted_at')
    .where('c.status', 'active')
    .whereNot('m.corporate_id', corporate.id)
    .whereNotNull('c.user_id')
    .distinct('c.user_id');

  const companyName = corporate.company_name || 'A company';
  const communityName = community.name || 'your community';
  const preview = postPreview(post.message);
  const message = preview
    ? `${companyName} posted in ${communityName}: "${preview}"`
    : `${companyName} shared a file in ${communityName}.`;
  const created = [];

  for (const member of members) {
    const saved = await insertNotification({
      userId: member.user_id,
      type: 'announcement',
      referenceId: post.id,
      title: 'New community announcement',
      message,
      kind: KINDS.COMMUNITY_ANNOUNCEMENT,
      meta: {
        communityId: Number(community.id),
        postId: Number(post.id),
        corporateId: Number(corporate.id),
      },
    });
    if (saved) created.push(mapNotification(saved));
  }

  return created;
}

/**
 * A live ad notifies companies in the ad's target category.
 * Community ads only reach members of that community.
 */
async function notifyReelCategoryAudience(reelId) {
  const reel = await db('reels as r')
    .join('corporates as owner', 'owner.id', 'r.corporate_id')
    .leftJoin('categories as cat', 'cat.id', 'r.category_id')
    .where('r.id', reelId)
    .whereNull('r.deleted_at')
    .where('r.status', 'active')
    .select(
      'r.id',
      'r.corporate_id',
      'r.category_id',
      'r.description',
      'r.visibility_scope',
      'r.community_id',
      'owner.company_name',
      'cat.name as category_name'
    )
    .first();

  if (!reel || !reel.category_id) return [];

  const recipients = db('corporates as c')
    .where('c.category_id', reel.category_id)
    .whereNot('c.id', reel.corporate_id)
    .whereNull('c.deleted_at')
    .where('c.status', 'active')
    .whereNotNull('c.user_id');

  if (reel.visibility_scope === 'community') {
    if (!reel.community_id) return [];
    recipients.whereExists(function inCommunity() {
      this.select(db.raw('1'))
        .from('networking_community_members as m')
        .whereRaw('m.corporate_id = c.id')
        .where('m.community_id', reel.community_id)
        .whereNull('m.deleted_at');
    });
  }

  const users = await recipients.distinct('c.user_id');
  const companyName = reel.company_name || 'A company';
  const categoryName = reel.category_name || 'your category';
  const preview = postPreview(reel.description);
  const message = preview
    ? `${companyName} posted a new ad in ${categoryName}: "${preview}"`
    : `${companyName} posted a new ad in ${categoryName}.`;
  const created = [];

  for (const user of users) {
    const saved = await insertNotification({
      userId: user.user_id,
      type: 'system',
      referenceId: reel.id,
      title: `New ad in ${categoryName}`,
      message,
      kind: KINDS.NEW_REEL_IN_CATEGORY,
      meta: {
        reelId: Number(reel.id),
        categoryId: Number(reel.category_id),
        corporateId: Number(reel.corporate_id),
        communityId: reel.community_id ? Number(reel.community_id) : null,
      },
    });
    if (saved) created.push(mapNotification(saved));
  }

  return created;
}

function queueReelCategoryAudience(reelId) {
  setImmediate(() => {
    notifyReelCategoryAudience(reelId).catch((error) => {
      console.error('New ad category notification failed:', error.message);
    });
  });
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
  notifyCommunityPost,
  notifyReelCategoryAudience,
  queueReelCategoryAudience,
};
