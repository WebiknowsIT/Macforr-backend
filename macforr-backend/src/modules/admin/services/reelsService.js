const { AppError, createAuditLog, db } = require('./shared');
const { resolvePublicUploadUrl } = require('../../../shared/middlewares/upload.middleware');

const REEL_STATUSES = ['active', 'inactive'];

function formatPostedAgo(dateValue) {
  if (!dateValue) return null;

  const createdAt = new Date(dateValue);
  if (Number.isNaN(createdAt.getTime())) return null;

  const diffMs = Date.now() - createdAt.getTime();
  const minutes = Math.floor(diffMs / 60000);

  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;

  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? '' : 's'} ago`;

  const months = Math.floor(days / 30);
  if (months < 12) return `${months} month${months === 1 ? '' : 's'} ago`;

  const years = Math.floor(months / 12);
  return `${years} year${years === 1 ? '' : 's'} ago`;
}

function mapReelRow(row) {
  return {
    id: row.id,
    corporateId: row.corporate_id,
    videoUri: resolvePublicUploadUrl(row.video_uri) || row.video_uri,
    mediaUri: resolvePublicUploadUrl(row.video_uri) || row.video_uri,
    creativeType: row.creative_type || 'video',
    placement: 'reel',
    source: row.source || 'admin',
    sponsored: Boolean(row.sponsored),
    company: row.company_name,
    logo: resolvePublicUploadUrl(row.logo_url) || row.logo_url,
    postedAgo: formatPostedAgo(row.created_at),
    location: row.head_office || row.address || null,
    category: row.sub_category_name || null,
    description: row.reel_description || row.corporate_description || null,
    contact: row.phone,
    email: row.email,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function reelSelect() {
  return [
    'r.id',
    'r.corporate_id',
    'r.video_uri',
    'r.creative_type',
    'r.description as reel_description',
    'r.source',
    'r.sponsored',
    'r.status',
    'r.created_at',
    'r.updated_at',
    'c.company_name',
    'c.logo_url',
    'c.description as corporate_description',
    'c.head_office',
    'c.address',
    'sc.name as sub_category_name',
    'u.email',
    'u.phone',
  ];
}

async function resolveCorporateId(corporateId) {
  const id = Number(corporateId);

  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('corporateId is required', 400);
  }

  const corporate = await db('corporates')
    .where({ id })
    .whereNull('deleted_at')
    .first();

  if (!corporate) {
    throw new AppError('Corporate not found', 400);
  }

  return id;
}

function applyReelJoins(queryBuilder) {
  return queryBuilder
    .innerJoin('corporates as c', 'c.id', 'r.corporate_id')
    .leftJoin('subcategories as sc', 'sc.id', 'c.subcategory_id')
    .leftJoin('users as u', 'u.id', 'c.user_id')
    .whereNull('r.deleted_at')
    .whereNull('c.deleted_at');
}

async function listReels({ query }) {
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 10), 1);
  const search = String(query.search || '').trim().toLowerCase();
  const status = String(query.status || '').trim();
  const corporateId = Number(query.corporateId || 0);
  const sponsored =
    query.sponsored === undefined || query.sponsored === ''
      ? null
      : String(query.sponsored) === 'true' || String(query.sponsored) === '1';
  const offset = (page - 1) * limit;

  let baseQuery = applyReelJoins(db('reels as r'));

  if (search) {
    baseQuery = baseQuery.andWhere(function () {
      this.whereRaw('LOWER(c.company_name) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(sc.name) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(c.head_office) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(c.address) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(c.description) like ?', [`%${search}%`]);
    });
  }

  if (status) {
    if (!REEL_STATUSES.includes(status)) {
      throw new AppError('Invalid status filter', 400);
    }
    baseQuery = baseQuery.andWhere('r.status', status);
  }

  if (corporateId) {
    baseQuery = baseQuery.andWhere('r.corporate_id', corporateId);
  }

  if (sponsored !== null) {
    baseQuery = baseQuery.andWhere('r.sponsored', sponsored);
  }

  const totalResult = await baseQuery.clone().count('* as count').first();
  const rows = await baseQuery
    .clone()
    .select(reelSelect())
    .orderBy('r.id', 'desc')
    .limit(limit)
    .offset(offset);

  return {
    items: rows.map(mapReelRow),
    pagination: {
      page,
      limit,
      total: Number(totalResult.count || 0),
    },
  };
}

async function getReelById(reelId) {
  const row = await applyReelJoins(db('reels as r'))
    .select(reelSelect())
    .where('r.id', reelId)
    .first();

  if (!row) {
    throw new AppError('Reel not found', 404);
  }

  return mapReelRow(row);
}

async function addReel({ payload, actor, context }) {
  const corporateId = await resolveCorporateId(payload.corporateId);
  const videoUri = String(payload.videoUri || '').trim();

  if (!videoUri) {
    throw new AppError('videoUri is required', 400);
  }

  const status = payload.status === 'inactive' ? 'inactive' : 'active';

  const [reel] = await db('reels')
    .insert({
      corporate_id: corporateId,
      video_uri: videoUri,
      sponsored: Boolean(payload.sponsored),
      status,
      created_by: actor.id,
      updated_by: actor.id,
    })
    .returning(['id']);

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'admin',
    action: 'create',
    status: 'success',
    referenceId: reel.id,
    referenceType: 'reel',
    newData: {
      corporateId,
      videoUri,
      sponsored: Boolean(payload.sponsored),
    },
    meta: { stage: 'reel_create' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return getReelById(reel.id);
}

async function updateReel({ reelId, payload, actor, context }) {
  await getReelById(reelId);

  const updates = {
    updated_by: actor.id,
    updated_at: db.fn.now(),
  };

  if (payload.corporateId !== undefined) {
    updates.corporate_id = await resolveCorporateId(payload.corporateId);
  }

  if (payload.videoUri !== undefined) {
    const videoUri = String(payload.videoUri || '').trim();
    if (!videoUri) {
      throw new AppError('videoUri cannot be empty', 400);
    }
    updates.video_uri = videoUri;
  }

  if (payload.sponsored !== undefined) {
    updates.sponsored = Boolean(payload.sponsored);
  }

  if (payload.status !== undefined) {
    if (!REEL_STATUSES.includes(payload.status)) {
      throw new AppError('status must be active or inactive', 400);
    }
    updates.status = payload.status;
  }

  await db('reels').where({ id: reelId }).update(updates);

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'admin',
    action: 'update',
    status: 'success',
    referenceId: reelId,
    referenceType: 'reel',
    newData: updates,
    meta: { stage: 'reel_update' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return getReelById(reelId);
}

async function deleteReel({ reelId, actor, context }) {
  await getReelById(reelId);

  await db('reels').where({ id: reelId }).update({
    deleted_at: db.fn.now(),
    status: 'inactive',
    updated_by: actor.id,
    updated_at: db.fn.now(),
  });

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'admin',
    action: 'delete',
    status: 'success',
    referenceId: reelId,
    referenceType: 'reel',
    meta: { stage: 'reel_delete' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });
}

module.exports = {
  addReel,
  deleteReel,
  getReelById,
  listReels,
  updateReel,
};
