const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');
const notificationsService = require('./notifications.service');
const {
  buildCorporateAnnouncementUrl,
  deleteLocalCorporateAnnouncement,
  resolvePublicUploadUrl,
} = require('../../../shared/middlewares/upload.middleware');

const TITLE_MAX = 180;
const DESCRIPTION_MAX = 1000;
const CATEGORIES = [
  { key: 'business_update', label: 'Business Update' },
  { key: 'financial_update', label: 'Financial Update' },
  { key: 'product_launch', label: 'Product Launch' },
  { key: 'award_recognition', label: 'Award & Recognition' },
  { key: 'others', label: 'Others' },
];

const CATEGORY_ALIASES = {
  business_update: 'business_update',
  financial_update: 'financial_update',
  product_launch: 'product_launch',
  award_recognition: 'award_recognition',
  award_and_recognition: 'award_recognition',
  others: 'others',
  other: 'others',
};

function listCategories() {
  return CATEGORIES;
}

async function loadCorporateByUserId(userId) {
  const user = await db('users')
    .where({ id: userId, role: 'corporate' })
    .whereNull('deleted_at')
    .first();

  if (!user) {
    throw new AppError('Corporate user not found', 404);
  }

  const corporate = await db('corporates')
    .where({ user_id: userId })
    .whereNull('deleted_at')
    .first();

  if (!corporate) {
    throw new AppError('Corporate profile not found', 404);
  }

  return { user, corporate };
}

function categoryLabel(key) {
  return CATEGORIES.find((item) => item.key === key)?.label || key;
}

function normalizeCategory(value) {
  const slug = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  return CATEGORY_ALIASES[slug] || null;
}

function normalizeStatus(value, fallback) {
  const status = String(value || '')
    .trim()
    .toLowerCase();
  if (!status) return fallback;
  if (status === 'published' || status === 'existing') return 'published';
  if (status === 'draft' || status === 'drafts') return 'draft';
  throw new AppError('status must be draft or published', 400);
}

function cleanText(value) {
  if (value === undefined || value === null) return '';
  return String(value).trim();
}

function parseStringList(value) {
  if (value === undefined || value === null || value === '') return [];
  if (Array.isArray(value)) {
    return value.map((item) => cleanText(item));
  }
  const text = String(value).trim();
  if (!text) return [];
  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) return parsed.map((item) => cleanText(item));
  } catch {
    // A single caption is valid form-data.
  }
  return [text];
}

function parseIdList(value) {
  return parseStringList(value)
    .flatMap((item) => String(item).split(','))
    .map((item) => Number(String(item).trim()))
    .filter((id) => Number.isInteger(id) && id > 0);
}

function assertYoutubeUrl(value) {
  const url = cleanText(value);
  if (!url) return null;
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new AppError('youtubeUrl must be a valid YouTube link', 400);
  }
  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
  if (host !== 'youtube.com' && host !== 'm.youtube.com' && host !== 'youtu.be') {
    throw new AppError('youtubeUrl must be a YouTube link', 400);
  }
  return url.slice(0, 500);
}

function attachmentKind(mimeType, fileName) {
  const mime = String(mimeType || '').toLowerCase();
  const ext = String(fileName || '')
    .split('.')
    .pop()
    .toLowerCase();
  if (mime.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(ext)) {
    return 'image';
  }
  if (mime.startsWith('video/') || ['mp4', 'mov', 'webm'].includes(ext)) {
    return 'video';
  }
  if (mime === 'application/pdf' || ext === 'pdf') return 'pdf';
  return 'document';
}

function formatTimeLabel(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  const timeZone = 'Asia/Kolkata';
  const time = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone,
  }).format(date);
  const dayKey = (input) =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(input);

  const target = dayKey(date);
  const today = dayKey(new Date());
  const yesterday = dayKey(new Date(Date.now() - 24 * 60 * 60 * 1000));
  if (target === today) return `Today at ${time}`;
  if (target === yesterday) return `Yesterday at ${time}`;

  const datePart = new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone,
  }).format(date);
  return `${datePart} at ${time}`;
}

function formatAnnouncement(row, attachments, req) {
  const files = (attachments || []).map((file) => ({
    id: Number(file.id),
    type: attachmentKind(file.mime_type, file.file_name),
    fileName: file.file_name,
    title: file.title || null,
    mimeType: file.mime_type || null,
    size: file.file_size == null ? null : Number(file.file_size),
    url: resolvePublicUploadUrl(file.file_url, req) || file.file_url,
  }));

  const timeSource = row.status === 'published' ? row.published_at || row.created_at : row.updated_at || row.created_at;

  return {
    id: Number(row.id),
    title: row.title,
    category: row.category,
    categoryLabel: categoryLabel(row.category),
    description: row.description || '',
    youtubeUrl: row.youtube_url || null,
    status: row.status,
    publishedAt: row.published_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    timeLabel: formatTimeLabel(timeSource),
    attachments: files,
  };
}

async function loadAttachments(announcementIds) {
  if (!announcementIds.length) return new Map();
  const rows = await db('corporate_announcement_attachments')
    .whereIn('announcement_id', announcementIds)
    .orderBy('display_order', 'asc')
    .orderBy('id', 'asc');

  const grouped = new Map();
  for (const row of rows) {
    const key = Number(row.announcement_id);
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(row);
  }
  return grouped;
}

async function findOwnedAnnouncement(corporateId, announcementId) {
  const id = Number(announcementId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Valid announcement id is required', 400);
  }

  const row = await db('corporate_announcements')
    .where({ id, corporate_id: corporateId })
    .whereNull('deleted_at')
    .first();

  if (!row) {
    throw new AppError('Announcement not found', 404);
  }

  return row;
}

function discardUploadedFiles(files) {
  for (const file of files || []) {
    if (file?.filename) {
      deleteLocalCorporateAnnouncement(buildCorporateAnnouncementUrl(null, file.filename));
    }
  }
}

function buildAttachmentRows(announcementId, files, titles, startOrder) {
  return (files || []).map((file, index) => ({
    announcement_id: announcementId,
    file_url: buildCorporateAnnouncementUrl(null, file.filename),
    file_name: cleanText(file.originalname).slice(0, 255) || file.filename,
    title: cleanText(titles[index]).slice(0, 255) || null,
    mime_type: file.mimetype || null,
    file_size: file.size == null ? null : Number(file.size),
    display_order: startOrder + index,
    created_at: db.fn.now(),
    updated_at: db.fn.now(),
  }));
}

function readContent({ payload, publishing }) {
  const title = cleanText(payload.title);
  const description = cleanText(payload.description ?? payload.briefDescription);
  const category = payload.category === undefined ? undefined : normalizeCategory(payload.category);
  const youtubeProvided = payload.youtubeUrl !== undefined || payload.youtube !== undefined;
  const youtubeUrl = youtubeProvided
    ? assertYoutubeUrl(payload.youtubeUrl ?? payload.youtube)
    : undefined;

  if (title.length > TITLE_MAX) {
    throw new AppError(`title must be ${TITLE_MAX} characters or fewer`, 400);
  }
  if (description.length > DESCRIPTION_MAX) {
    throw new AppError(`description must be ${DESCRIPTION_MAX} characters or fewer`, 400);
  }
  if (payload.category !== undefined && payload.category !== '' && !category) {
    throw new AppError(
      `category must be one of: ${CATEGORIES.map((item) => item.label).join(', ')}`,
      400
    );
  }
  if (!title) throw new AppError('title is required', 400);
  if (!category) throw new AppError('category is required', 400);
  if (publishing && !description) throw new AppError('description is required', 400);

  return {
    title,
    description: description || null,
    category,
    youtubeUrl,
    youtubeProvided,
  };
}

async function countsFor(corporateId) {
  const rows = await db('corporate_announcements')
    .where({ corporate_id: corporateId })
    .whereNull('deleted_at')
    .select('status')
    .count('* as count')
    .groupBy('status');

  const counts = { published: 0, draft: 0 };
  for (const row of rows) {
    if (row.status === 'published' || row.status === 'draft') {
      counts[row.status] = Number(row.count || 0);
    }
  }
  return counts;
}

async function present(row, req) {
  const grouped = await loadAttachments([row.id]);
  return formatAnnouncement(row, grouped.get(Number(row.id)) || [], req);
}

async function listAnnouncements({ userId, query, req }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const status = normalizeStatus(query?.status, 'published');

  const rows = await db('corporate_announcements')
    .where({ corporate_id: corporate.id, status })
    .whereNull('deleted_at')
    .orderBy(status === 'published' ? 'published_at' : 'updated_at', 'desc')
    .orderBy('id', 'desc');

  const grouped = await loadAttachments(rows.map((row) => row.id));
  const counts = await countsFor(corporate.id);

  return {
    status,
    counts,
    items: rows.map((row) => formatAnnouncement(row, grouped.get(Number(row.id)) || [], req)),
  };
}

async function getAnnouncement({ userId, announcementId, req }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const row = await findOwnedAnnouncement(corporate.id, announcementId);
  return present(row, req);
}

async function createAnnouncement({ userId, payload, files, req }) {
  const { user, corporate } = await loadCorporateByUserId(userId);
  const status = normalizeStatus(payload.status, 'published');
  let committed = false;

  try {
    const content = readContent({ payload, publishing: status === 'published' });
    const titles = parseStringList(payload.attachmentTitles ?? payload.attachmentTitle);
    const now = new Date();

    const created = await db.transaction(async (trx) => {
      const inserted = await trx('corporate_announcements')
        .insert({
          corporate_id: corporate.id,
          title: content.title,
          category: content.category,
          description: content.description,
          youtube_url: content.youtubeUrl || null,
          status,
          published_at: status === 'published' ? now : null,
          created_by: user.id,
          created_at: now,
          updated_at: now,
        })
        .returning('*');

      const row = inserted[0];
      const attachmentRows = buildAttachmentRows(row.id, files, titles, 0);
      if (attachmentRows.length) {
        await trx('corporate_announcement_attachments').insert(attachmentRows);
      }
      return row;
    });

    committed = true;
    if (status === 'published') {
      await notificationsService.notifyCommunityAnnouncement({
        corporate,
        announcement: created,
      });
    }
    return present(created, req);
  } catch (error) {
    if (!committed) discardUploadedFiles(files);
    throw error;
  }
}

async function updateAnnouncement({ userId, announcementId, payload, files, req }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const existing = await findOwnedAnnouncement(corporate.id, announcementId);
  const nextStatus =
    payload.status === undefined ? existing.status : normalizeStatus(payload.status, existing.status);
  let committed = false;

  try {
    const merged = {
      title: payload.title === undefined ? existing.title : payload.title,
      category: payload.category === undefined ? existing.category : payload.category,
      description: payload.description === undefined ? existing.description : payload.description,
      youtubeUrl:
        payload.youtubeUrl === undefined && payload.youtube === undefined
          ? existing.youtube_url
          : payload.youtubeUrl ?? payload.youtube,
    };
    const content = readContent({ payload: merged, publishing: nextStatus === 'published' });
    const titles = parseStringList(payload.attachmentTitles ?? payload.attachmentTitle);
    const removeIds = parseIdList(payload.removeAttachmentIds);

    const updated = await db.transaction(async (trx) => {
      const publishedAt =
        nextStatus === 'published' ? existing.published_at || new Date() : null;

      await trx('corporate_announcements')
        .where({ id: existing.id })
        .update({
          title: content.title,
          category: content.category,
          description: content.description,
          youtube_url: content.youtubeProvided ? content.youtubeUrl : existing.youtube_url,
          status: nextStatus,
          published_at: publishedAt,
          updated_at: trx.fn.now(),
        });

      if (removeIds.length) {
        const removing = await trx('corporate_announcement_attachments')
          .where({ announcement_id: existing.id })
          .whereIn('id', removeIds);
        await trx('corporate_announcement_attachments')
          .where({ announcement_id: existing.id })
          .whereIn('id', removeIds)
          .del();
        removing.forEach((file) => deleteLocalCorporateAnnouncement(file.file_url));
      }

      if (files?.length) {
        const last = await trx('corporate_announcement_attachments')
          .where({ announcement_id: existing.id })
          .max('display_order as maxOrder')
          .first();
        const start = Number(last?.maxOrder || 0) + 1;
        await trx('corporate_announcement_attachments').insert(
          buildAttachmentRows(existing.id, files, titles, start)
        );
      }

      return trx('corporate_announcements').where({ id: existing.id }).first();
    });

    committed = true;
    if (existing.status !== 'published' && nextStatus === 'published') {
      await notificationsService.notifyCommunityAnnouncement({
        corporate,
        announcement: updated,
      });
    }
    return present(updated, req);
  } catch (error) {
    if (!committed) discardUploadedFiles(files);
    throw error;
  }
}

async function publishAnnouncement({ userId, announcementId, req }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const existing = await findOwnedAnnouncement(corporate.id, announcementId);
  readContent({
    payload: {
      title: existing.title,
      category: existing.category,
      description: existing.description,
      youtubeUrl: existing.youtube_url,
    },
    publishing: true,
  });

  await db('corporate_announcements')
    .where({ id: existing.id })
    .update({
      status: 'published',
      published_at: existing.published_at || new Date(),
      updated_at: db.fn.now(),
    });

  const row = await db('corporate_announcements').where({ id: existing.id }).first();
  if (existing.status !== 'published') {
    await notificationsService.notifyCommunityAnnouncement({
      corporate,
      announcement: row,
    });
  }
  return present(row, req);
}

async function deleteAnnouncement({ userId, announcementId }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const existing = await findOwnedAnnouncement(corporate.id, announcementId);
  const files = await db('corporate_announcement_attachments').where({
    announcement_id: existing.id,
  });

  await db('corporate_announcements').where({ id: existing.id }).update({
    deleted_at: db.fn.now(),
    updated_at: db.fn.now(),
  });

  files.forEach((file) => deleteLocalCorporateAnnouncement(file.file_url));
  return { id: Number(existing.id) };
}

module.exports = {
  listCategories,
  listAnnouncements,
  getAnnouncement,
  createAnnouncement,
  updateAnnouncement,
  publishAnnouncement,
  deleteAnnouncement,
};
