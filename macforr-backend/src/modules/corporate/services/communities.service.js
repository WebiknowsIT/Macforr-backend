const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');
const notificationsService = require('./notifications.service');
const {
  buildCommunityAttachmentUrl,
  buildCommunityImageUrl,
  pickCommunityAttachmentFile,
  resolvePublicUploadUrl,
  toStoredUploadPath,
} = require('../../../shared/middlewares/upload.middleware');
const {
  applyDiscoverableBusinessFilter,
} = require('../utils/discoverableBusinessFilter');

const COMMUNITY_NAME_MAX = 120;
const COMMUNITY_DESCRIPTION_MAX = 2000;
const POST_MESSAGE_MAX = 4000;
const MEMBER_ROLES = ['owner', 'admin', 'member'];
const ATTACHMENT_TYPES = ['image', 'document'];

async function loadCorporateByUserId(userId) {
  const user = await db('users')
    .where({ id: userId, role: 'corporate' })
    .whereNull('deleted_at')
    .first();

  if (!user) {
    throw new AppError('Corporate user not found', 404);
  }

  const corporate = await db('corporates')
    .where({ user_id: user.id })
    .whereNull('deleted_at')
    .first();

  if (!corporate) {
    throw new AppError('Corporate profile not found', 404);
  }

  return { user, corporate };
}

function parsePositiveInt(value, field, { min = 1 } = {}) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min) {
    throw new AppError(`${field} is required`, 400);
  }
  return parsed;
}

function parseOptionalPositiveInt(value) {
  if (value === undefined || value === null || value === '') return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) return null;
  return parsed;
}

function parseCorporateIds(raw) {
  let values = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      values = Array.isArray(parsed) ? parsed : [trimmed];
    } catch {
      values = trimmed.split(',').map((part) => part.trim()).filter(Boolean);
    }
  }

  if (!Array.isArray(values)) {
    values = [values];
  }

  const ids = [];
  const seen = new Set();
  for (const value of values) {
    const id = Number(value);
    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError('corporateIds must be a list of valid company ids', 400);
    }
    if (!seen.has(id)) {
      seen.add(id);
      ids.push(id);
    }
  }
  return ids;
}

function initialsFromName(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return 'CO';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
}

function attachmentTypeFromMime(mime, originalName = '') {
  const type = String(mime || '').toLowerCase();
  if (type.startsWith('image/')) return 'image';
  if (
    type === 'application/pdf' ||
    type.includes('document') ||
    type.includes('msword') ||
    type.includes('officedocument') ||
    type === 'text/plain' ||
    /\.(pdf|doc|docx|xls|xlsx|ppt|pptx|txt)$/i.test(originalName)
  ) {
    return 'document';
  }
  return null;
}

async function getCommunityOrThrow(communityId, { includeDeleted = false } = {}) {
  const id = parsePositiveInt(communityId, 'community id');
  const query = db('networking_communities').where({ id });
  if (!includeDeleted) {
    query.whereNull('deleted_at');
  }
  const community = await query.first();
  if (!community) {
    throw new AppError('Community not found', 404);
  }
  return community;
}

async function getMembership(communityId, corporateId) {
  return db('networking_community_members')
    .where({
      community_id: communityId,
      corporate_id: corporateId,
    })
    .whereNull('deleted_at')
    .first();
}

async function requireMembership(communityId, corporateId) {
  const membership = await getMembership(communityId, corporateId);
  if (!membership) {
    throw new AppError('You are not a member of this community', 403);
  }
  return membership;
}

async function requireOwnerOrAdmin(communityId, corporateId) {
  const membership = await requireMembership(communityId, corporateId);
  if (!['owner', 'admin'].includes(membership.role)) {
    throw new AppError('Only community owners or admins can manage members', 403);
  }
  return membership;
}

/** Owner/admin may share community announcements and community reels. */
async function requireContentPublisher(communityId, corporateId) {
  const membership = await requireMembership(communityId, corporateId);
  if (!['owner', 'admin'].includes(membership.role)) {
    throw new AppError(
      'Only community owners or admins can share content in this community',
      403
    );
  }
  return membership;
}

async function countActiveMembers(communityId) {
  const row = await applyDiscoverableBusinessFilter(
    db('networking_community_members as m')
      .innerJoin('corporates as c', 'c.id', 'm.corporate_id')
      .where('m.community_id', communityId)
      .whereNull('m.deleted_at')
      .whereNull('c.deleted_at')
      .where('c.status', 'active')
  )
    .countDistinct('m.id as count')
    .first();
  return Number(row?.count || 0);
}

async function assertDiscoverableCorporates(corporateIds) {
  if (!corporateIds.length) return;

  const rows = await applyDiscoverableBusinessFilter(
    db('corporates as c')
      .whereIn('c.id', corporateIds)
      .whereNull('c.deleted_at')
      .where('c.status', 'active')
  ).select('c.id', 'c.company_name');

  const allowed = new Set(rows.map((row) => Number(row.id)));
  const rejected = corporateIds.filter((id) => !allowed.has(id));
  if (rejected.length) {
    throw new AppError(
      `Company not eligible to join (complete onboarding first): ${rejected.join(', ')}`,
      400
    );
  }
}

function resolveCommunityImageUrl(row) {
  return resolvePublicUploadUrl(row.image_url) || row.image_url || null;
}

function mapCommunityListItem(row, index = 0) {
  return {
    id: String(row.id),
    name: row.name,
    description: row.description || null,
    image: resolveCommunityImageUrl(row),
    initials: initialsFromName(row.name),
    memberCount: Number(row.member_count || 0),
    memberCountLabel: `${Number(row.member_count || 0)} ${
      Number(row.member_count || 0) === 1 ? 'company' : 'companies'
    }`,
    role: row.role || null,
    badge: String(index + 1).padStart(2, '0'),
    chatCount: Number(row.chat_count || 0),
    unreadCount: Number(row.unread_count || 0),
    lastMessage: row.last_message || null,
    createdAt: row.created_at,
  };
}

function lastMessagePreview(post) {
  if (!post) return null;
  const text = String(post.message || '').replace(/\s+/g, ' ').trim();
  let preview = text ? (text.length > 80 ? `${text.slice(0, 77)}...` : text) : null;
  if (!preview && post.attachment_type) {
    preview = post.attachment_type === 'image' ? 'Photo' : 'Document';
  }
  return {
    id: String(post.id),
    text: preview,
    attachmentType: post.attachment_type || null,
    authorCorporateId: String(post.author_corporate_id),
    authorName: post.company_name || null,
    createdAt: post.created_at,
  };
}

async function loadChatStats({ communityIds, corporateId }) {
  const stats = new Map();
  if (!communityIds.length) return stats;

  const [countRows, lastRows] = await Promise.all([
    db('networking_community_posts as p')
      .innerJoin('networking_community_members as m', function joinMember() {
        this.on('m.community_id', '=', 'p.community_id')
          .andOnVal('m.corporate_id', corporateId)
          .andOnNull('m.deleted_at');
      })
      .whereIn('p.community_id', communityIds)
      .whereNull('p.deleted_at')
      .groupBy('p.community_id')
      .select(
        'p.community_id',
        db.raw('COUNT(p.id) as chat_count'),
        db.raw(
          `COUNT(p.id) FILTER (
            WHERE p.author_corporate_id <> ?
              AND p.created_at > COALESCE(m.last_read_at, m.created_at)
          ) as unread_count`,
          [corporateId]
        )
      ),
    db
      .select('lp.*')
      .from(
        db('networking_community_posts as p')
          .leftJoin('corporates as c', 'c.id', 'p.author_corporate_id')
          .whereIn('p.community_id', communityIds)
          .whereNull('p.deleted_at')
          .select(
            'p.id',
            'p.community_id',
            'p.author_corporate_id',
            'p.message',
            'p.attachment_type',
            'p.created_at',
            'c.company_name',
            db.raw('ROW_NUMBER() OVER (PARTITION BY p.community_id ORDER BY p.created_at DESC, p.id DESC) as rn')
          )
          .as('lp')
      )
      .where('lp.rn', 1),
  ]);

  for (const row of countRows) {
    stats.set(Number(row.community_id), {
      chat_count: Number(row.chat_count || 0),
      unread_count: Number(row.unread_count || 0),
    });
  }
  for (const row of lastRows) {
    const key = Number(row.community_id);
    stats.set(key, { ...(stats.get(key) || {}), last_message: lastMessagePreview(row) });
  }
  return stats;
}

/** Unread messages across every community the corporate belongs to (ignores paging and search). */
async function countTotalUnread(corporateId) {
  const row = await db('networking_community_posts as p')
    .innerJoin('networking_community_members as m', function joinMember() {
      this.on('m.community_id', '=', 'p.community_id')
        .andOnVal('m.corporate_id', corporateId)
        .andOnNull('m.deleted_at');
    })
    .innerJoin('networking_communities as nc', 'nc.id', 'p.community_id')
    .whereNull('nc.deleted_at')
    .whereNull('p.deleted_at')
    .whereNot('p.author_corporate_id', corporateId)
    .whereRaw('p.created_at > COALESCE(m.last_read_at, m.created_at)')
    .count('p.id as count')
    .first();

  return Number(row?.count || 0);
}

async function markCommunityRead(communityId, corporateId) {
  await db('networking_community_members')
    .where({ community_id: communityId, corporate_id: corporateId })
    .whereNull('deleted_at')
    .update({ last_read_at: db.fn.now(), updated_at: db.fn.now() });
}

function mapCommunityDetail(row, membership) {
  return {
    id: String(row.id),
    name: row.name,
    description: row.description || null,
    image: resolveCommunityImageUrl(row),
    initials: initialsFromName(row.name),
    memberCount: Number(row.member_count || 0),
    memberCountLabel: `${Number(row.member_count || 0)} Members`,
    role: membership?.role || null,
    createdByCorporateId: String(row.created_by_corporate_id),
    welcomeTitle: `Welcome to your ${row.name}`,
    welcomeMessage:
      'Use this Chat to send important admin announcements to all your Members',
    createdAt: row.created_at,
  };
}

function mapMemberRow(row) {
  const badges = [];
  if (String(row.kyc_status || '').toLowerCase() === 'approved') {
    badges.push({ key: 'verified', label: 'Verified' });
  }
  return {
    id: String(row.corporate_id),
    corporateId: String(row.corporate_id),
    name: row.company_name,
    logo: resolvePublicUploadUrl(row.logo_url) || row.logo_url || null,
    initials: initialsFromName(row.company_name),
    industry: row.industry_name || null,
    location: row.head_office || row.address || null,
    subtitle: [row.industry_name, row.head_office || row.address].filter(Boolean).join(' · ') || null,
    role: row.role,
    kycStatus: row.kyc_status || null,
    badges,
    joinedAt: row.created_at,
  };
}

function mapPostRow(row, memberCount) {
  const attachmentUrl = resolvePublicUploadUrl(row.attachment_url) || row.attachment_url || null;
  return {
    id: String(row.id),
    communityId: String(row.community_id),
    message: row.message || null,
    attachment: attachmentUrl
      ? {
          url: attachmentUrl,
          type: row.attachment_type || null,
          name: row.attachment_name || null,
          size: row.attachment_size != null ? Number(row.attachment_size) : null,
          sizeLabel:
            row.attachment_size != null
              ? `${(Number(row.attachment_size) / (1024 * 1024)).toFixed(1)} MB`
              : null,
        }
      : null,
    author: {
      corporateId: String(row.author_corporate_id),
      name: row.company_name,
      logo: resolvePublicUploadUrl(row.logo_url) || row.logo_url || null,
      initials: initialsFromName(row.company_name),
    },
    label: 'Admin Announcement',
    sentToLabel: `Sent to ${memberCount} members`,
    createdAt: row.created_at,
  };
}

async function createCommunity({ userId, payload, imageFile }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const name = String(payload?.name || '').trim();
  const description = String(payload?.description || '').trim();

  if (!name) {
    throw new AppError('Community name is required', 400);
  }
  if (name.length > COMMUNITY_NAME_MAX) {
    throw new AppError(`Community name must be ${COMMUNITY_NAME_MAX} characters or fewer`, 400);
  }
  if (description.length > COMMUNITY_DESCRIPTION_MAX) {
    throw new AppError(
      `Community description must be ${COMMUNITY_DESCRIPTION_MAX} characters or fewer`,
      400
    );
  }

  let imageUrl = null;
  if (imageFile?.filename) {
    imageUrl = toStoredUploadPath(buildCommunityImageUrl(null, imageFile.filename));
  } else {
    const rawImage =
      payload?.image ||
      payload?.imageUrl ||
      payload?.image_url ||
      payload?.communityImage ||
      null;
    if (rawImage) {
      imageUrl = toStoredUploadPath(String(rawImage).trim()) || String(rawImage).trim();
    }
  }

  const created = await db.transaction(async (trx) => {
    const [community] = await trx('networking_communities')
      .insert({
        name,
        description: description || null,
        image_url: imageUrl,
        created_by_corporate_id: corporate.id,
      })
      .returning([
        'id',
        'name',
        'description',
        'image_url',
        'created_by_corporate_id',
        'created_at',
      ]);

    await trx('networking_community_members').insert({
      community_id: community.id,
      corporate_id: corporate.id,
      role: 'owner',
      added_by_corporate_id: corporate.id,
    });

    return community;
  });

  return mapCommunityDetail(
    { ...created, member_count: 1 },
    { role: 'owner' }
  );
}

async function listCommunities({ userId, query }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 20), 1);
  const search = String(query.search || '').trim().toLowerCase();
  const offset = (page - 1) * limit;

  let baseQuery = db('networking_communities as nc')
    .innerJoin('networking_community_members as m', function joinMember() {
      this.on('m.community_id', '=', 'nc.id')
        .andOnVal('m.corporate_id', corporate.id)
        .andOnNull('m.deleted_at');
    })
    .whereNull('nc.deleted_at');

  if (search) {
    baseQuery = baseQuery.andWhere(function searchFilter() {
      this.whereRaw('LOWER(nc.name) like ?', [`%${search}%`]).orWhereRaw(
        'LOWER(nc.description) like ?',
        [`%${search}%`]
      );
    });
  }

  const totalResult = await baseQuery.clone().countDistinct('nc.id as count').first();

  const rows = await baseQuery
    .clone()
    .select(
      'nc.id',
      'nc.name',
      'nc.description',
      'nc.image_url',
      'nc.created_at',
      'm.role'
    )
    .orderBy('nc.created_at', 'desc')
    .limit(limit)
    .offset(offset);

  const communityIds = rows.map((row) => row.id);
  const memberCountById = new Map();
  if (communityIds.length) {
    const countRows = await applyDiscoverableBusinessFilter(
      db('networking_community_members as cm')
        .innerJoin('corporates as c', 'c.id', 'cm.corporate_id')
        .whereIn('cm.community_id', communityIds)
        .whereNull('cm.deleted_at')
        .whereNull('c.deleted_at')
        .where('c.status', 'active')
    )
      .groupBy('cm.community_id')
      .select('cm.community_id', db.raw('COUNT(DISTINCT cm.id) as member_count'));

    for (const row of countRows) {
      memberCountById.set(Number(row.community_id), Number(row.member_count || 0));
    }
  }

  const [chatStats, totalUnreadCount] = await Promise.all([
    loadChatStats({ communityIds, corporateId: corporate.id }),
    countTotalUnread(corporate.id),
  ]);

  return {
    items: rows.map((row, index) =>
      mapCommunityListItem(
        {
          ...row,
          member_count: memberCountById.get(Number(row.id)) || 0,
          ...(chatStats.get(Number(row.id)) || {}),
        },
        offset + index
      )
    ),
    totalUnreadCount,
    pagination: {
      page,
      limit,
      total: Number(totalResult?.count || 0),
    },
  };
}

async function getCommunity({ userId, communityId }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const community = await getCommunityOrThrow(communityId);
  const membership = await requireMembership(community.id, corporate.id);
  const memberCount = await countActiveMembers(community.id);

  // Opening the community chat screen counts as seen.
  await markCommunityRead(community.id, corporate.id);

  return mapCommunityDetail({ ...community, member_count: memberCount }, membership);
}

async function listMemberCandidates({ userId, communityId, query }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const community = await getCommunityOrThrow(communityId);
  await requireOwnerOrAdmin(community.id, corporate.id);

  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 20), 1);
  const search = String(query.search || '').trim().toLowerCase();
  const offset = (page - 1) * limit;

  const memberIds = await db('networking_community_members')
    .where({ community_id: community.id })
    .whereNull('deleted_at')
    .pluck('corporate_id');

  let baseQuery = db('corporates as c')
    .leftJoin('users as u', 'u.id', 'c.user_id')
    .leftJoin('categories as ind', 'ind.id', 'c.category_id')
    .whereNull('c.deleted_at')
    .whereNull('u.deleted_at')
    .where('c.status', 'active')
    .whereNotIn('c.id', memberIds.length ? memberIds : [0]);

  baseQuery = applyDiscoverableBusinessFilter(baseQuery);

  if (search) {
    baseQuery = baseQuery.andWhere(function searchFilter() {
      this.whereRaw('LOWER(c.company_name) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(ind.name) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(c.head_office) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(c.address) like ?', [`%${search}%`]);
    });
  }

  const totalResult = await baseQuery.clone().count('* as count').first();
  const rows = await baseQuery
    .clone()
    .select(
      'c.id as corporate_id',
      'c.company_name',
      'c.logo_url',
      'c.head_office',
      'c.address',
      'c.kyc_status',
      'ind.name as industry_name',
      db.raw("'member' as role"),
      db.raw('NULL as created_at')
    )
    .orderBy('c.company_name', 'asc')
    .limit(limit)
    .offset(offset);

  return {
    communityId: String(community.id),
    communityName: community.name,
    items: rows.map(mapMemberRow),
    pagination: {
      page,
      limit,
      total: Number(totalResult?.count || 0),
    },
  };
}

async function listMembers({ userId, communityId, query }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const community = await getCommunityOrThrow(communityId);
  await requireMembership(community.id, corporate.id);

  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 50), 1);
  const search = String(query.search || '').trim().toLowerCase();
  const offset = (page - 1) * limit;

  let baseQuery = db('networking_community_members as m')
    .innerJoin('corporates as c', 'c.id', 'm.corporate_id')
    .leftJoin('categories as ind', 'ind.id', 'c.category_id')
    .where('m.community_id', community.id)
    .whereNull('m.deleted_at')
    .whereNull('c.deleted_at')
    .where('c.status', 'active');

  baseQuery = applyDiscoverableBusinessFilter(baseQuery);

  if (search) {
    baseQuery = baseQuery.andWhere(function searchFilter() {
      this.whereRaw('LOWER(c.company_name) like ?', [`%${search}%`]);
    });
  }

  const totalResult = await baseQuery.clone().count('* as count').first();
  const rows = await baseQuery
    .clone()
    .select(
      'm.corporate_id',
      'm.role',
      'm.created_at',
      'c.company_name',
      'c.logo_url',
      'c.head_office',
      'c.address',
      'c.kyc_status',
      'ind.name as industry_name'
    )
    .orderByRaw(
      "CASE m.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, c.company_name ASC"
    )
    .limit(limit)
    .offset(offset);

  return {
    communityId: String(community.id),
    items: rows.map(mapMemberRow),
    pagination: {
      page,
      limit,
      total: Number(totalResult?.count || 0),
    },
  };
}

async function addMembers({ userId, communityId, payload }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const community = await getCommunityOrThrow(communityId);
  await requireOwnerOrAdmin(community.id, corporate.id);

  const corporateIds = parseCorporateIds(payload?.corporateIds || payload?.companyIds);
  if (!corporateIds.length) {
    throw new AppError('Select at least one company to add', 400);
  }

  const existing = await db('corporates')
    .whereIn('id', corporateIds)
    .whereNull('deleted_at')
    .where('status', 'active')
    .select('id');

  const existingIds = new Set(existing.map((row) => Number(row.id)));
  const missing = corporateIds.filter((id) => !existingIds.has(id));
  if (missing.length) {
    throw new AppError(`Company not found: ${missing.join(', ')}`, 404);
  }

  await assertDiscoverableCorporates(corporateIds);

  const alreadyMembers = await db('networking_community_members')
    .where({ community_id: community.id })
    .whereIn('corporate_id', corporateIds)
    .whereNull('deleted_at')
    .pluck('corporate_id');
  const alreadySet = new Set(alreadyMembers.map(Number));

  const softDeleted = await db('networking_community_members')
    .where({ community_id: community.id })
    .whereIn('corporate_id', corporateIds)
    .whereNotNull('deleted_at')
    .select('id', 'corporate_id');

  const softDeletedByCorporate = new Map(
    softDeleted.map((row) => [Number(row.corporate_id), row.id])
  );

  const toInsert = [];
  const restored = [];

  await db.transaction(async (trx) => {
    for (const id of corporateIds) {
      if (alreadySet.has(id) || id === corporate.id) continue;

      const softId = softDeletedByCorporate.get(id);
      if (softId) {
        await trx('networking_community_members')
          .where({ id: softId })
          .update({
            deleted_at: null,
            role: 'member',
            added_by_corporate_id: corporate.id,
            updated_at: trx.fn.now(),
          });
        restored.push(id);
        continue;
      }

      toInsert.push({
        community_id: community.id,
        corporate_id: id,
        role: 'member',
        added_by_corporate_id: corporate.id,
      });
    }

    if (toInsert.length) {
      await trx('networking_community_members').insert(toInsert);
    }
  });

  const addedCount = toInsert.length + restored.length;
  const memberCount = await countActiveMembers(community.id);

  return {
    communityId: String(community.id),
    addedCount,
    skippedCount: corporateIds.length - addedCount,
    memberCount,
    message:
      addedCount === 1
        ? '1 company added to the community'
        : `${addedCount} companies added to the community`,
  };
}

/**
 * Add companies as community admins (same community).
 * New companies are inserted as admin; existing members are promoted to admin.
 * Admins can share community announcements and community reels.
 */
async function addAdmins({ userId, communityId, payload }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const community = await getCommunityOrThrow(communityId);
  await requireOwnerOrAdmin(community.id, corporate.id);

  const corporateIds = parseCorporateIds(payload?.corporateIds || payload?.companyIds);
  if (!corporateIds.length) {
    throw new AppError('Select at least one company to add as admin', 400);
  }

  const existing = await db('corporates')
    .whereIn('id', corporateIds)
    .whereNull('deleted_at')
    .where('status', 'active')
    .select('id');

  const existingIds = new Set(existing.map((row) => Number(row.id)));
  const missing = corporateIds.filter((id) => !existingIds.has(id));
  if (missing.length) {
    throw new AppError(`Company not found: ${missing.join(', ')}`, 404);
  }

  await assertDiscoverableCorporates(corporateIds);

  const membershipRows = await db('networking_community_members')
    .where({ community_id: community.id })
    .whereIn('corporate_id', corporateIds)
    .select('id', 'corporate_id', 'role', 'deleted_at');

  const byCorporate = new Map(
    membershipRows.map((row) => [Number(row.corporate_id), row])
  );

  const ownerCorporateId = Number(community.created_by_corporate_id);
  const toInsert = [];
  const promoted = [];
  const restored = [];
  const alreadyAdmin = [];
  const skippedOwner = [];

  await db.transaction(async (trx) => {
    for (const id of corporateIds) {
      if (id === ownerCorporateId) {
        skippedOwner.push(id);
        continue;
      }

      const row = byCorporate.get(id);
      if (row && !row.deleted_at) {
        if (row.role === 'admin') {
          alreadyAdmin.push(id);
          continue;
        }
        if (row.role === 'owner') {
          skippedOwner.push(id);
          continue;
        }
        await trx('networking_community_members')
          .where({ id: row.id })
          .update({
            role: 'admin',
            added_by_corporate_id: corporate.id,
            updated_at: trx.fn.now(),
          });
        promoted.push(id);
        continue;
      }

      if (row && row.deleted_at) {
        await trx('networking_community_members')
          .where({ id: row.id })
          .update({
            deleted_at: null,
            role: 'admin',
            added_by_corporate_id: corporate.id,
            updated_at: trx.fn.now(),
          });
        restored.push(id);
        continue;
      }

      toInsert.push({
        community_id: community.id,
        corporate_id: id,
        role: 'admin',
        added_by_corporate_id: corporate.id,
      });
    }

    if (toInsert.length) {
      await trx('networking_community_members').insert(toInsert);
    }
  });

  const addedCount = toInsert.length + restored.length + promoted.length;
  const memberCount = await countActiveMembers(community.id);

  return {
    communityId: String(community.id),
    addedCount,
    insertedCount: toInsert.length,
    promotedCount: promoted.length,
    restoredCount: restored.length,
    alreadyAdminCount: alreadyAdmin.length,
    skippedOwnerCount: skippedOwner.length,
    adminCorporateIds: [...toInsert.map((r) => r.corporate_id), ...promoted, ...restored].map(
      String
    ),
    memberCount,
    message:
      addedCount === 1
        ? '1 community admin added'
        : `${addedCount} community admins added`,
  };
}

async function removeMember({ userId, communityId, memberCorporateId }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const community = await getCommunityOrThrow(communityId);
  await requireOwnerOrAdmin(community.id, corporate.id);

  const targetId = parsePositiveInt(memberCorporateId, 'member corporate id');
  if (targetId === Number(community.created_by_corporate_id)) {
    throw new AppError('Community owner cannot be removed', 400);
  }

  const membership = await getMembership(community.id, targetId);
  if (!membership) {
    throw new AppError('Member not found in this community', 404);
  }

  await db('networking_community_members')
    .where({ id: membership.id })
    .update({
      deleted_at: db.fn.now(),
      updated_at: db.fn.now(),
    });

  return {
    communityId: String(community.id),
    removedCorporateId: String(targetId),
    memberCount: await countActiveMembers(community.id),
  };
}

async function createPost({ userId, communityId, payload, file, req }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const community = await getCommunityOrThrow(communityId);
  await requireContentPublisher(community.id, corporate.id);

  const message = String(payload?.message || payload?.text || '').trim();
  if (message.length > POST_MESSAGE_MAX) {
    throw new AppError(`Message must be ${POST_MESSAGE_MAX} characters or fewer`, 400);
  }

  const uploaded = file || pickCommunityAttachmentFile(req);
  let attachmentUrl = null;
  let attachmentType = null;
  let attachmentName = null;
  let attachmentSize = null;

  if (uploaded) {
    attachmentType =
      attachmentTypeFromMime(uploaded.mimetype, uploaded.originalname) ||
      String(payload?.attachmentType || '').trim() ||
      null;
    if (!ATTACHMENT_TYPES.includes(attachmentType)) {
      throw new AppError('Attachment must be an image or document', 400);
    }
    attachmentUrl = buildCommunityAttachmentUrl(req, uploaded.filename);
    attachmentName = uploaded.originalname || uploaded.filename;
    attachmentSize = uploaded.size != null ? Number(uploaded.size) : null;
  } else if (payload?.attachmentUrl) {
    attachmentUrl = toStoredUploadPath(payload.attachmentUrl) || payload.attachmentUrl;
    attachmentType = String(payload.attachmentType || '').trim() || null;
    attachmentName = payload.attachmentName || null;
    attachmentSize = parseOptionalPositiveInt(payload.attachmentSize);
    if (attachmentType && !ATTACHMENT_TYPES.includes(attachmentType)) {
      throw new AppError('attachmentType must be image or document', 400);
    }
  }

  if (!message && !attachmentUrl) {
    throw new AppError('Provide a message or an attachment', 400);
  }

  const [post] = await db('networking_community_posts')
    .insert({
      community_id: community.id,
      author_corporate_id: corporate.id,
      message: message || null,
      attachment_url: attachmentUrl,
      attachment_type: attachmentType,
      attachment_name: attachmentName,
      attachment_size: attachmentSize,
    })
    .returning(['id']);

  try {
    await notificationsService.notifyCommunityPost({
      corporate,
      community,
      post: { id: post.id, message },
    });
  } catch (error) {
    console.error('Community post notification failed:', error.message);
  }

  const memberCount = await countActiveMembers(community.id);
  const row = await db('networking_community_posts as p')
    .innerJoin('corporates as c', 'c.id', 'p.author_corporate_id')
    .where('p.id', post.id)
    .select(
      'p.*',
      'c.company_name',
      'c.logo_url'
    )
    .first();

  return mapPostRow(row, memberCount);
}

async function listPosts({ userId, communityId, query }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const community = await getCommunityOrThrow(communityId);
  await requireMembership(community.id, corporate.id);

  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 20), 1);
  const offset = (page - 1) * limit;
  const memberCount = await countActiveMembers(community.id);

  if (page === 1) {
    await markCommunityRead(community.id, corporate.id);
  }

  const baseQuery = db('networking_community_posts as p')
    .where('p.community_id', community.id)
    .whereNull('p.deleted_at');

  const totalResult = await baseQuery.clone().count('* as count').first();
  const rows = await baseQuery
    .clone()
    .innerJoin('corporates as c', 'c.id', 'p.author_corporate_id')
    .select('p.*', 'c.company_name', 'c.logo_url')
    .orderBy('p.created_at', 'desc')
    .limit(limit)
    .offset(offset);

  return {
    communityId: String(community.id),
    items: rows.map((row) => mapPostRow(row, memberCount)),
    pagination: {
      page,
      limit,
      total: Number(totalResult?.count || 0),
    },
  };
}

async function deletePost({ userId, communityId, postId }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const community = await getCommunityOrThrow(communityId);
  const membership = await requireMembership(community.id, corporate.id);

  const id = parsePositiveInt(postId, 'post id');
  const post = await db('networking_community_posts')
    .where({ id, community_id: community.id })
    .whereNull('deleted_at')
    .first();

  if (!post) {
    throw new AppError('Post not found', 404);
  }

  const canDelete =
    Number(post.author_corporate_id) === Number(corporate.id) ||
    ['owner', 'admin'].includes(membership.role);

  if (!canDelete) {
    throw new AppError('You cannot delete this post', 403);
  }

  await db('networking_community_posts')
    .where({ id })
    .update({
      deleted_at: db.fn.now(),
      updated_at: db.fn.now(),
    });

  return { id: String(id), deleted: true };
}

async function assertCommunityMembership(corporateId, communityId) {
  const community = await getCommunityOrThrow(communityId);
  await requireMembership(community.id, corporateId);
  return community;
}

async function assertCommunityContentPublisher(corporateId, communityId) {
  const community = await getCommunityOrThrow(communityId);
  await requireContentPublisher(community.id, corporateId);
  return community;
}

async function markRead({ userId, communityId }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const community = await getCommunityOrThrow(communityId);
  await requireMembership(community.id, corporate.id);
  await markCommunityRead(community.id, corporate.id);

  return {
    communityId: String(community.id),
    unreadCount: 0,
  };
}

module.exports = {
  MEMBER_ROLES,
  markRead,
  addAdmins,
  addMembers,
  assertCommunityContentPublisher,
  assertCommunityMembership,
  createCommunity,
  createPost,
  deletePost,
  getCommunity,
  getMembership,
  listCommunities,
  listMemberCandidates,
  listMembers,
  listPosts,
  removeMember,
};
