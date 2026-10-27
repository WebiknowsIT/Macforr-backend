const db = require('../../config/db');
const AppError = require('../errors/AppError');

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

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
    readAt: row.read_at || null,
    meta,
    createdAt: row.created_at,
  };
}

function baseQuery(userId) {
  return db('notifications').where({ user_id: userId }).whereNull('deleted_at');
}

function parseReadFilter(value) {
  const status = String(value || '').trim().toLowerCase();
  if (!status || status === 'all') return null;
  if (status === 'unread') return false;
  if (status === 'read') return true;
  throw new AppError('status must be all, read, or unread', 400);
}

async function countUnread(userId) {
  const row = await baseQuery(userId).where({ is_read: false }).count('* as count').first();
  return Number(row?.count || 0);
}

async function listNotifications({ userId, query = {} }) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || DEFAULT_LIMIT, 1), MAX_LIMIT);
  const isRead = parseReadFilter(query.status);

  const filtered = baseQuery(userId);
  if (isRead !== null) {
    filtered.andWhere({ is_read: isRead });
  }

  const [totalRow, rows, unreadCount] = await Promise.all([
    filtered.clone().count('* as count').first(),
    filtered
      .clone()
      .orderBy('id', 'desc')
      .limit(limit)
      .offset((page - 1) * limit),
    countUnread(userId),
  ]);

  const total = Number(totalRow?.count || 0);
  const totalPages = Math.max(Math.ceil(total / limit), 1);

  return {
    items: rows.map(mapNotification),
    unreadCount,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
}

async function setReadState({ userId, notificationId, isRead = true }) {
  const id = Number(notificationId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Valid notification id is required', 400);
  }

  const existing = await baseQuery(userId).where({ id }).first();
  if (!existing) {
    throw new AppError('Notification not found', 404);
  }

  const read = isRead !== false;
  const [updated] = await db('notifications')
    .where({ id: existing.id })
    .update({
      is_read: read,
      read_at: read ? existing.read_at || db.fn.now() : null,
      updated_at: db.fn.now(),
    })
    .returning('*');

  return {
    notification: mapNotification(updated),
    unreadCount: await countUnread(userId),
  };
}

async function markAllRead({ userId }) {
  const updated = await baseQuery(userId)
    .where({ is_read: false })
    .update({
      is_read: true,
      read_at: db.fn.now(),
      updated_at: db.fn.now(),
    });

  return {
    markedRead: Number(updated || 0),
    unreadCount: 0,
  };
}

const MAX_DELETE_IDS = 500;

function parseNotificationIds(value) {
  const list = Array.isArray(value) ? value : value != null && value !== '' ? [value] : [];
  if (!list.length) {
    throw new AppError('notification_ids must be a non-empty array', 400);
  }
  if (list.length > MAX_DELETE_IDS) {
    throw new AppError(`You can delete up to ${MAX_DELETE_IDS} notifications at once`, 400);
  }

  const ids = list.map((item) => Number(item));
  if (ids.some((id) => !Number.isInteger(id) || id <= 0)) {
    throw new AppError('notification_ids must contain valid notification ids', 400);
  }
  return [...new Set(ids)];
}

async function deleteNotifications({ userId, notificationIds }) {
  const ids = parseNotificationIds(notificationIds);

  const deletedIds = await baseQuery(userId)
    .whereIn('id', ids)
    .update({
      deleted_at: db.fn.now(),
      updated_at: db.fn.now(),
    })
    .returning('id');

  const deleted = deletedIds.map((row) => String(row.id ?? row));
  const deletedSet = new Set(deleted);

  return {
    deletedCount: deleted.length,
    deletedIds: deleted,
    notFoundIds: ids.map(String).filter((id) => !deletedSet.has(id)),
    unreadCount: await countUnread(userId),
  };
}

module.exports = {
  mapNotification,
  countUnread,
  listNotifications,
  setReadState,
  markAllRead,
  deleteNotifications,
};
