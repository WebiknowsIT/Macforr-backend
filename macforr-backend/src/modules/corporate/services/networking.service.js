const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');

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

function locationFromCorporate(row) {
  return row.head_office || row.address || null;
}

async function listCoveragesForCorporateIds(corporateIds) {
  if (!corporateIds.length) {
    return new Map();
  }

  const rows = await db('corporate_coverages as cc')
    .innerJoin('coverages as cov', 'cov.id', 'cc.coverage_id')
    .whereIn('cc.corporate_id', corporateIds)
    .whereNull('cov.deleted_at')
    .select('cc.corporate_id', 'cov.name')
    .orderBy('cov.name', 'asc');

  const map = new Map();
  for (const row of rows) {
    const current = map.get(row.corporate_id) || [];
    current.push(row.name);
    map.set(row.corporate_id, current);
  }
  return map;
}

async function listSavedCorporateIds(saverCorporateId) {
  const rows = await db('corporate_saves')
    .where({
      saver_corporate_id: saverCorporateId,
      type: 'profile',
    })
    .whereNotNull('saved_corporate_id')
    .select('saved_corporate_id');

  return new Set(rows.map((row) => Number(row.saved_corporate_id)));
}

async function listSavedReelIds(saverCorporateId) {
  const rows = await db('corporate_saves')
    .where({
      saver_corporate_id: saverCorporateId,
      type: 'media',
    })
    .whereNotNull('reel_id')
    .select('reel_id');

  return new Set(rows.map((row) => Number(row.reel_id)));
}

async function listReels({ userId, query }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 20), 1);
  const offset = (page - 1) * limit;

  const baseQuery = db('reels as r')
    .innerJoin('corporates as c', 'c.id', 'r.corporate_id')
    .leftJoin('sub_categories as sc', 'sc.id', 'c.sub_category_id')
    .leftJoin('users as u', 'u.id', 'c.user_id')
    .whereNull('r.deleted_at')
    .whereNull('c.deleted_at')
    .where('r.status', 'active')
    .where('c.status', 'active');

  const totalResult = await baseQuery.clone().count('* as count').first();
  const rows = await baseQuery
    .clone()
    .select(
      'r.id',
      'r.corporate_id',
      'r.video_uri',
      'r.sponsored',
      'r.created_at',
      'c.company_name',
      'c.logo_url',
      'c.description',
      'c.head_office',
      'c.address',
      'sc.name as sub_category_name',
      'u.email',
      'u.phone'
    )
    .orderBy('r.sponsored', 'desc')
    .orderBy('r.id', 'desc')
    .limit(limit)
    .offset(offset);

  const savedReelIds = await listSavedReelIds(corporate.id);

  return {
    items: rows.map((row) => ({
      id: String(row.id),
      videoUri: row.video_uri,
      sponsored: Boolean(row.sponsored),
      company: row.company_name,
      logo: row.logo_url,
      postedAgo: formatPostedAgo(row.created_at),
      location: locationFromCorporate(row),
      category: row.sub_category_name || null,
      description: row.description || null,
      contact: row.phone || null,
      email: row.email || null,
      corporateId: String(row.corporate_id),
      saved: savedReelIds.has(Number(row.id)),
    })),
    pagination: {
      page,
      limit,
      total: Number(totalResult.count || 0),
    },
  };
}

async function listBusinesses({ userId, query }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 20), 1);
  const search = String(query.search || '').trim().toLowerCase();
  const offset = (page - 1) * limit;

  let baseQuery = db('corporates as c')
    .leftJoin('users as u', 'u.id', 'c.user_id')
    .leftJoin('industries as ind', 'ind.id', 'c.industry_id')
    .leftJoin('sub_categories as sc', 'sc.id', 'c.sub_category_id')
    .whereNull('c.deleted_at')
    .whereNull('u.deleted_at')
    .where('c.status', 'active')
    .andWhere('c.id', '!=', corporate.id);

  if (search) {
    baseQuery = baseQuery.andWhere(function () {
      this.whereRaw('LOWER(c.company_name) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(ind.name) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(sc.name) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(c.description) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(c.head_office) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(c.address) like ?', [`%${search}%`]);
    });
  }

  const totalResult = await baseQuery.clone().count('* as count').first();
  const rows = await baseQuery
    .clone()
    .select(
      'c.id',
      'c.company_name',
      'c.logo_url',
      'c.description',
      'c.head_office',
      'c.address',
      'c.kyc_status',
      'ind.name as industry_name',
      'sc.name as sub_category_name'
    )
    .orderBy('c.company_name', 'asc')
    .limit(limit)
    .offset(offset);

  const savedIds = await listSavedCorporateIds(corporate.id);

  const popular = await db('corporates')
    .whereNull('deleted_at')
    .where('status', 'active')
    .andWhere('id', '!=', corporate.id)
    .select('id', 'company_name as name', 'logo_url as logo')
    .orderBy('id', 'desc')
    .limit(8);

  return {
    items: rows.map((row) => ({
      id: String(row.id),
      name: row.company_name,
      logo: {
        uri: row.logo_url || null,
      },
      location: locationFromCorporate(row),
      category: row.industry_name || row.sub_category_name || null,
      description: row.description || null,
      verified: row.kyc_status === 'approved',
      saved: savedIds.has(Number(row.id)),
    })),
    popularSearches: popular.map((row) => ({
      id: String(row.id),
      name: row.name,
      logo: row.logo,
    })),
    pagination: {
      page,
      limit,
      total: Number(totalResult.count || 0),
    },
  };
}

async function getBusinessDetails({ userId, businessId }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const id = Number(businessId);

  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Valid business id is required', 400);
  }

  const row = await db('corporates as c')
    .leftJoin('users as u', 'u.id', 'c.user_id')
    .leftJoin('industries as ind', 'ind.id', 'c.industry_id')
    .leftJoin('sub_categories as sc', 'sc.id', 'c.sub_category_id')
    .leftJoin('business_types as bt', 'bt.id', 'c.business_type_id')
    .where('c.id', id)
    .whereNull('c.deleted_at')
    .whereNull('u.deleted_at')
    .where('c.status', 'active')
    .select(
      'c.id',
      'c.company_name',
      'c.tagline',
      'c.cover_image',
      'c.description',
      'c.established',
      'c.website',
      'c.linkedin',
      'c.head_office',
      'c.map_image',
      'c.logo_url',
      'c.kyc_status',
      'ind.name as industry_name',
      'sc.name as sub_category_name',
      'bt.name as business_type_name',
      'u.email',
      'u.phone'
    )
    .first();

  if (!row) {
    throw new AppError('Business not found', 404);
  }

  const coverageMap = await listCoveragesForCorporateIds([row.id]);
  const savedIds = await listSavedCorporateIds(corporate.id);

  return {
    id: String(row.id),
    name: row.company_name,
    tagline: row.tagline || null,
    coverImage: row.cover_image || null,
    logo: row.logo_url || null,
    description: row.description || null,
    industry: row.industry_name || null,
    subCategory: row.sub_category_name || null,
    established: row.established || null,
    businessType: row.business_type_name || null,
    coverage: coverageMap.get(row.id) || [],
    website: row.website || null,
    linkedin: row.linkedin || null,
    email: row.email || null,
    phone: row.phone || null,
    headOffice: row.head_office || null,
    mapImage: row.map_image || null,
    verified: row.kyc_status === 'approved',
    saved: savedIds.has(Number(row.id)),
  };
}

async function listSaved({ userId, query }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const type = String(query.type || 'profile').trim();

  if (!['profile', 'media', 'all'].includes(type)) {
    throw new AppError('type must be profile, media, or all', 400);
  }

  const result = {
    savedProfiles: [],
    savedMedia: [],
  };

  if (type === 'profile' || type === 'all') {
    const rows = await db('corporate_saves as cs')
      .innerJoin('corporates as c', 'c.id', 'cs.saved_corporate_id')
      .leftJoin('industries as ind', 'ind.id', 'c.industry_id')
      .leftJoin('sub_categories as sc', 'sc.id', 'c.sub_category_id')
      .where('cs.saver_corporate_id', corporate.id)
      .where('cs.type', 'profile')
      .whereNull('c.deleted_at')
      .where('c.status', 'active')
      .select(
        'c.id',
        'c.company_name',
        'c.logo_url',
        'c.description',
        'c.head_office',
        'c.address',
        'c.kyc_status',
        'ind.name as industry_name',
        'sc.name as sub_category_name',
        'cs.created_at'
      )
      .orderBy('cs.id', 'desc');

    result.savedProfiles = rows.map((row) => ({
      id: String(row.id),
      name: row.company_name,
      logo: {
        uri: row.logo_url || null,
      },
      location: locationFromCorporate(row),
      category: row.industry_name || row.sub_category_name || null,
      description: row.description || null,
      verified: row.kyc_status === 'approved',
      saved: true,
    }));
  }

  if (type === 'media' || type === 'all') {
    const rows = await db('corporate_saves as cs')
      .innerJoin('reels as r', 'r.id', 'cs.reel_id')
      .innerJoin('corporates as c', 'c.id', 'r.corporate_id')
      .leftJoin('sub_categories as sc', 'sc.id', 'c.sub_category_id')
      .leftJoin('users as u', 'u.id', 'c.user_id')
      .where('cs.saver_corporate_id', corporate.id)
      .where('cs.type', 'media')
      .whereNull('r.deleted_at')
      .whereNull('c.deleted_at')
      .where('r.status', 'active')
      .select(
        'r.id',
        'r.corporate_id',
        'r.video_uri',
        'r.sponsored',
        'r.created_at',
        'c.company_name',
        'c.logo_url',
        'c.description',
        'c.head_office',
        'c.address',
        'sc.name as sub_category_name',
        'u.email',
        'u.phone'
      )
      .orderBy('cs.id', 'desc');

    result.savedMedia = rows.map((row) => ({
      id: String(row.id),
      videoUri: row.video_uri,
      sponsored: Boolean(row.sponsored),
      company: row.company_name,
      logo: row.logo_url,
      postedAgo: formatPostedAgo(row.created_at),
      location: locationFromCorporate(row),
      category: row.sub_category_name || null,
      description: row.description || null,
      contact: row.phone || null,
      email: row.email || null,
      corporateId: String(row.corporate_id),
      saved: true,
    }));
  }

  return result;
}

async function saveBusiness({ userId, businessId }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const id = Number(businessId);

  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Valid business id is required', 400);
  }

  if (id === Number(corporate.id)) {
    throw new AppError('Cannot save your own business profile', 400);
  }

  const target = await db('corporates')
    .where({ id })
    .whereNull('deleted_at')
    .where('status', 'active')
    .first();

  if (!target) {
    throw new AppError('Business not found', 404);
  }

  const existing = await db('corporate_saves')
    .where({
      saver_corporate_id: corporate.id,
      saved_corporate_id: id,
      type: 'profile',
    })
    .first();

  if (!existing) {
    await db('corporate_saves').insert({
      saver_corporate_id: corporate.id,
      saved_corporate_id: id,
      type: 'profile',
    });
  }

  return { saved: true, businessId: String(id) };
}

async function unsaveBusiness({ userId, businessId }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const id = Number(businessId);

  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Valid business id is required', 400);
  }

  await db('corporate_saves')
    .where({
      saver_corporate_id: corporate.id,
      saved_corporate_id: id,
      type: 'profile',
    })
    .del();

  return { saved: false, businessId: String(id) };
}

async function saveReel({ userId, reelId }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const id = Number(reelId);

  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Valid reel id is required', 400);
  }

  const reel = await db('reels')
    .where({ id })
    .whereNull('deleted_at')
    .where('status', 'active')
    .first();

  if (!reel) {
    throw new AppError('Reel not found', 404);
  }

  const existing = await db('corporate_saves')
    .where({
      saver_corporate_id: corporate.id,
      reel_id: id,
      type: 'media',
    })
    .first();

  if (!existing) {
    await db('corporate_saves').insert({
      saver_corporate_id: corporate.id,
      reel_id: id,
      type: 'media',
    });
  }

  return { saved: true, reelId: String(id) };
}

async function unsaveReel({ userId, reelId }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const id = Number(reelId);

  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Valid reel id is required', 400);
  }

  await db('corporate_saves')
    .where({
      saver_corporate_id: corporate.id,
      reel_id: id,
      type: 'media',
    })
    .del();

  return { saved: false, reelId: String(id) };
}

module.exports = {
  getBusinessDetails,
  listBusinesses,
  listReels,
  listSaved,
  saveBusiness,
  saveReel,
  unsaveBusiness,
  unsaveReel,
};
