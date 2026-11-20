const fs = require('fs');
const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');
const {
  BUSINESS_TYPE_TARGETS,
  CREATIVE_TYPES,
  DEFAULT_DAILY_BUDGET,
  DEFAULT_DURATION_DAYS,
  DESCRIPTION_MAX_LENGTH,
  DURATION_PRESETS,
  GST_RATE,
  PLATFORM_FEE,
  REEL_REPORT_DESCRIPTION_MAX_LENGTH,
  REEL_REPORT_REASONS,
  REEL_REPORT_THANK_YOU,
  VISIBILITY_SCOPES,
  VIDEO_MAX_DURATION_SECONDS,
} = require('../constants/networkingCampaign');
const {
  buildNetworkingReelUrl,
  deleteLocalNetworkingReel,
  pickNetworkingReelFile,
  resolvePublicUploadUrl,
  toStoredUploadPath,
} = require('../../../shared/middlewares/upload.middleware');
const communitiesService = require('./communities.service');
const notificationsService = require('./notifications.service');
const paymentsService = require('../../../shared/services/payments.service');
const {
  applyDiscoverableBusinessFilter,
  businessVerifiedSelectSql,
  isBusinessVerified,
} = require('../utils/discoverableBusinessFilter');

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

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function toIsoDate(value) {
  if (!value) return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  const text = String(value).trim();
  return text ? text.slice(0, 10) : null;
}

function addDaysIso(isoDate, days) {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + Number(days));
  return date.toISOString().slice(0, 10);
}

function money(value) {
  return Number(Number(value || 0).toFixed(2));
}

function formatLookup(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    name: row.name,
    slug: row.slug || null,
  };
}

function creativeTypeFromMime(mime) {
  const type = String(mime || '').toLowerCase();
  if (type.startsWith('image/')) return 'image';
  if (type.startsWith('video/')) return 'video';
  return null;
}

function mediaFieldsForCreative(creativeType, uri) {
  const resolved = resolvePublicUploadUrl(uri) || uri || null;
  if (!resolved) {
    return {};
  }

  if (creativeType === 'image') {
    return { mediaUri: resolved };
  }

  return { videoUri: resolved };
}

function mapReelFeedItem(row, savedReelIds, reportedReelIds = new Set()) {
  const creativeType = row.creative_type || 'video';
  return {
    id: String(row.id),
    placement: 'reel',
    ...mediaFieldsForCreative(creativeType, row.video_uri),
    creativeType,
    sponsored: Boolean(row.sponsored),
    visibilityScope: row.visibility_scope || 'public',
    communityId: row.community_id != null ? String(row.community_id) : null,
    rank: row.rank != null ? Number(row.rank) : null,
    company: row.company_name,
    logo: resolvePublicUploadUrl(row.logo_url) || row.logo_url,
    postedAgo: formatPostedAgo(row.created_at),
    location: locationFromCorporate(row),
    category: row.sub_category_name || row.industry_name || null,
    description: row.reel_description || row.description || null,
    contact: row.phone || null,
    email: row.email || null,
    corporateId: String(row.corporate_id),
    saved: savedReelIds.has(Number(row.id)),
    reported: reportedReelIds.has(Number(row.id)),
  };
}

function findReelReportReason(value) {
  const text = String(value || '').trim().toLowerCase();
  if (!text) return null;

  return (
    REEL_REPORT_REASONS.find(
      (item) => item.key === text || item.label.toLowerCase() === text
    ) || null
  );
}

async function loadAudienceProfile(corporate) {
  const businessType = corporate.business_type_id
    ? await db('business_types').where({ id: corporate.business_type_id }).whereNull('deleted_at').first()
    : null;

  return {
    businessTypeSlug: businessType?.slug || null,
    industryId: corporate.category_id ? Number(corporate.category_id) : null,
    subCategoryId: corporate.subcategory_id ? Number(corporate.subcategory_id) : null,
    turnoverBand: corporate.turnover_band || null,
  };
}

function applyActiveCampaignAudienceFilter(queryBuilder, audience) {
  const today = todayIsoDate();

  return queryBuilder.andWhere(function activePaidReel() {
    this.where('r.status', 'active')
      .andWhere('r.payment_status', 'paid')
      .andWhere(function openOrCurrent() {
        this.whereNull('r.ends_on').orWhere('r.ends_on', '>=', today);
      });

    if (audience.businessTypeSlug) {
      this.andWhere(function businessTypeMatch() {
        this.whereNull('r.business_type')
          .orWhere('r.business_type', 'both')
          .orWhere('r.business_type', audience.businessTypeSlug);
      });
    }

    if (audience.industryId) {
      this.andWhere(function industryMatch() {
        this.whereNull('r.category_id').orWhere('r.category_id', audience.industryId);
      });
    }

    if (audience.subCategoryId) {
      this.andWhere(function subCategoryMatch() {
        this.whereNull('r.subcategory_id').orWhere('r.subcategory_id', audience.subCategoryId);
      });
    }
  });
}

function parsePositiveInt(value, field, { min = 1 } = {}) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min) {
    throw new AppError(`${field} is required`, 400);
  }
  return parsed;
}

function parseOptionalFk(value, field) {
  if (value === undefined || value === null || value === '') return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new AppError(`Valid ${field} is required`, 400);
  }
  return parsed;
}

function parseDailyBudget(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new AppError('dailyBudget must be greater than 0', 400);
  }
  return money(amount);
}

function parseDurationDays(value) {
  const days = Number(value || DEFAULT_DURATION_DAYS);
  if (!Number.isInteger(days) || days < 1 || days > 90) {
    throw new AppError('durationDays must be between 1 and 90', 400);
  }
  return days;
}

function parseDescription(value) {
  const description = String(value || '').trim();
  if (!description) {
    throw new AppError('description is required', 400);
  }
  if (description.length > DESCRIPTION_MAX_LENGTH) {
    throw new AppError(`description must be ${DESCRIPTION_MAX_LENGTH} characters or fewer`, 400);
  }
  return description;
}

function parseBusinessTypeTarget(value) {
  const key = String(value || '').trim().toLowerCase();
  if (!BUSINESS_TYPE_TARGETS.some((item) => item.key === key)) {
    throw new AppError('businessType must be goods, services, or both', 400);
  }
  return key;
}

function buildPaymentSummary(sponsorshipAmount) {
  const sponsorship = money(sponsorshipAmount);
  const platformFee = money(PLATFORM_FEE);
  const gstAmount = money((sponsorship + platformFee) * GST_RATE);
  const payableAmount = money(sponsorship + platformFee + gstAmount);

  return {
    sponsorship,
    platformFee,
    gstRate: GST_RATE,
    gstAmount,
    totalPayable: payableAmount,
    currency: 'INR',
  };
}

function buildEstimate({ dailyBudget, durationDays }) {
  const budget = parseDailyBudget(dailyBudget ?? DEFAULT_DAILY_BUDGET);
  const days = parseDurationDays(durationDays);
  const startsOn = todayIsoDate();
  const endsOn = addDaysIso(startsOn, days - 1);
  const totalAmount = money(budget * days);
  const payment = buildPaymentSummary(totalAmount);

  return {
    dailyBudget: budget,
    durationDays: days,
    totalAmount,
    currency: 'INR',
    startsOn,
    endsOn,
    payment,
    note: 'Estimated rank is based on daily budget among active paid reels.',
  };
}

async function expireCompletedReelCampaigns(trx = db, corporateId = null) {
  const today = todayIsoDate();
  const query = trx('reels')
    .where({ status: 'active' })
    .whereNotNull('ends_on')
    .andWhere('ends_on', '<', today)
    .whereNull('deleted_at');

  if (corporateId) {
    query.andWhere({ corporate_id: corporateId });
  }

  await query.update({
    status: 'completed',
    rank: null,
    updated_at: trx.fn.now(),
  });
}

async function findActiveReelCampaign(corporateId, trx = db) {
  const today = todayIsoDate();

  return trx('reels')
    .where({ corporate_id: corporateId, status: 'active' })
    .whereNull('deleted_at')
    .andWhere(function publicScopeOnly() {
      this.whereNull('visibility_scope').orWhere('visibility_scope', 'public');
    })
    .andWhere(function openOrCurrent() {
      this.whereNull('ends_on').orWhere('ends_on', '>=', today);
    })
    .select('id', 'ends_on')
    .first();
}

async function storedRankForCampaign(campaignId, trx = db) {
  const row = await trx('reels').where({ id: campaignId }).whereNull('deleted_at').first();
  if (!row || row.rank == null) return null;
  return Number(row.rank);
}

async function recalculateActiveReelCampaignRanks(trx = db) {
  const today = todayIsoDate();

  await expireCompletedReelCampaigns(trx);
  await trx('reels').update({ rank: null });

  const ranked = await trx('reels')
    .where({ status: 'active', payment_status: 'paid' })
    .whereNull('deleted_at')
    .andWhere(function publicScopeOnly() {
      this.whereNull('visibility_scope').orWhere('visibility_scope', 'public');
    })
    .andWhere(function openOrCurrent() {
      this.whereNull('ends_on').orWhere('ends_on', '>=', today);
    })
    .orderBy('daily_budget', 'desc')
    .orderBy('paid_amount', 'desc')
    .orderBy('id', 'asc')
    .select('id');

  for (let index = 0; index < ranked.length; index += 1) {
    await trx('reels')
      .where({ id: ranked[index].id })
      .update({
        rank: index + 1,
        updated_at: trx.fn.now(),
      });
  }
}

async function resolveTargetLookups({ industryId, subCategoryId, stateId, cityId }) {
  let industry = null;
  let subCategory = null;
  let state = null;
  let city = null;

  if (industryId) {
    industry = await db('categories').where({ id: industryId }).whereNull('deleted_at').first();
    if (!industry) {
      throw new AppError('Category not found', 400);
    }
  }

  if (subCategoryId) {
    subCategory = await db('subcategories').where({ id: subCategoryId }).whereNull('deleted_at').first();
    if (!subCategory) {
      throw new AppError('Subcategory not found', 400);
    }
    if (industryId && Number(subCategory.category_id) !== Number(industryId)) {
      throw new AppError('Subcategory does not belong to the selected category', 400);
    }
  }

  if (stateId) {
    state = await db('states').where({ id: stateId }).whereNull('deleted_at').first();
    if (!state) {
      throw new AppError('State not found', 400);
    }
  }

  if (cityId) {
    city = await db('cities').where({ id: cityId }).whereNull('deleted_at').first();
    if (!city) {
      throw new AppError('City not found', 400);
    }
    if (stateId && city.state_id && Number(city.state_id) !== Number(stateId)) {
      throw new AppError('City does not belong to the selected state', 400);
    }
  }

  return { industry, subCategory, state, city };
}

async function listCoveragesForCorporateIds(corporateIds) {
  if (!corporateIds.length) {
    return new Map();
  }

  const rows = await db('corporate_cities as cc')
    .innerJoin('cities as cov', 'cov.id', 'cc.city_id')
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

async function listReportedReelIds(reporterCorporateId) {
  const rows = await db('reel_reports')
    .where({ reporter_corporate_id: reporterCorporateId })
    .select('reel_id');

  return new Set(rows.map((row) => Number(row.reel_id)));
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
  const communityIdRaw = query.communityId || query.community_id || null;
  const communityId =
    communityIdRaw !== null && communityIdRaw !== undefined && String(communityIdRaw).trim() !== ''
      ? parsePositiveInt(communityIdRaw, 'communityId')
      : null;

  let baseQuery = db('reels as r')
    .innerJoin('corporates as c', 'c.id', 'r.corporate_id')
    .leftJoin('subcategories as sc', 'sc.id', 'c.subcategory_id')
    .leftJoin('categories as ind', 'ind.id', 'c.category_id')
    .leftJoin('users as u', 'u.id', 'c.user_id')
    .whereNull('r.deleted_at')
    .whereNull('c.deleted_at')
    .whereIn('r.status', ['active'])
    .where('c.status', 'active')
    .where('r.corporate_id', '!=', corporate.id);

  if (communityId) {
    await communitiesService.assertCommunityMembership(corporate.id, communityId);
    baseQuery = baseQuery
      .where('r.visibility_scope', 'community')
      .where('r.community_id', communityId);
  } else {
    const audience = await loadAudienceProfile(corporate);
    baseQuery = baseQuery.andWhere(function publicScopeOnly() {
      this.whereNull('r.visibility_scope').orWhere('r.visibility_scope', 'public');
    });
    baseQuery = applyActiveCampaignAudienceFilter(baseQuery, audience);
  }

  const totalResult = await baseQuery.clone().count('* as count').first();
  const rows = await baseQuery
    .clone()
    .select(
      'r.id',
      'r.corporate_id',
      'r.video_uri',
      'r.creative_type',
      'r.description as reel_description',
      'r.sponsored',
      'r.visibility_scope',
      'r.community_id',
      'r.created_at',
      'r.rank',
      'c.company_name',
      'c.logo_url',
      'c.description',
      'c.head_office',
      'c.address',
      'sc.name as sub_category_name',
      'ind.name as industry_name',
      'u.email',
      'u.phone'
    )
    .modify((qb) => {
      if (communityId) {
        qb.orderBy('r.id', 'desc');
      } else {
        qb.orderBy('r.rank', 'asc').orderBy('r.id', 'desc');
      }
    })
    .limit(limit)
    .offset(offset);

  const [savedReelIds, reportedReelIds] = await Promise.all([
    listSavedReelIds(corporate.id),
    listReportedReelIds(corporate.id),
  ]);

  return {
    ...(communityId ? { communityId: String(communityId) } : {}),
    items: rows.map((row) => mapReelFeedItem(row, savedReelIds, reportedReelIds)),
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
    .leftJoin('categories as ind', 'ind.id', 'c.category_id')
    .leftJoin('subcategories as sc', 'sc.id', 'c.subcategory_id')
    .whereNull('c.deleted_at')
    .whereNull('u.deleted_at')
    .where('c.status', 'active')
    .andWhere('c.id', '!=', corporate.id);

  baseQuery = applyDiscoverableBusinessFilter(baseQuery);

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
      'c.cover_image',
      'c.description',
      'c.head_office',
      'c.address',
      'c.kyc_status',
      'c.is_profile_verified',
      'ind.name as industry_name',
      'sc.name as sub_category_name',
      'u.phone',
      db.raw(`${businessVerifiedSelectSql('c')} as verified`)
    )
    .orderBy('c.company_name', 'asc')
    .limit(limit)
    .offset(offset);

  const savedIds = await listSavedCorporateIds(corporate.id);

  const popular = await applyDiscoverableBusinessFilter(
    db('corporates as c')
      .whereNull('c.deleted_at')
      .where('c.status', 'active')
      .andWhere('c.id', '!=', corporate.id)
  )
    .select('c.id', 'c.company_name as name', 'c.logo_url as logo')
    .orderBy('c.id', 'desc')
    .limit(8);

  return {
    items: rows.map((row) => ({
      id: String(row.id),
      name: row.company_name,
      logo: {
        uri: resolvePublicUploadUrl(row.logo_url) || row.logo_url || null,
      },
      coverImage: {
        uri: resolvePublicUploadUrl(row.cover_image) || row.cover_image || null,
      },
      phone: row.phone || null,
      location: locationFromCorporate(row),
      category: row.industry_name || row.sub_category_name || null,
      description: row.description || null,
      verified: isBusinessVerified(row),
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

  const row = await applyDiscoverableBusinessFilter(
    db('corporates as c')
      .leftJoin('users as u', 'u.id', 'c.user_id')
      .leftJoin('categories as ind', 'ind.id', 'c.category_id')
      .leftJoin('subcategories as sc', 'sc.id', 'c.subcategory_id')
      .leftJoin('business_types as bt', 'bt.id', 'c.business_type_id')
      .where('c.id', id)
      .whereNull('c.deleted_at')
      .whereNull('u.deleted_at')
      .where('c.status', 'active')
  )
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
      'c.is_profile_verified',
      'ind.name as industry_name',
      'sc.name as sub_category_name',
      'bt.name as business_type_name',
      'u.email',
      'u.phone',
      db.raw(`${businessVerifiedSelectSql('c')} as verified`)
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
    verified: isBusinessVerified(row),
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
    const rows = await applyDiscoverableBusinessFilter(
      db('corporate_saves as cs')
        .innerJoin('corporates as c', 'c.id', 'cs.saved_corporate_id')
        .leftJoin('categories as ind', 'ind.id', 'c.category_id')
        .leftJoin('subcategories as sc', 'sc.id', 'c.subcategory_id')
        .where('cs.saver_corporate_id', corporate.id)
        .where('cs.type', 'profile')
        .whereNull('c.deleted_at')
        .where('c.status', 'active')
    )
      .select(
        'c.id',
        'c.company_name',
        'c.logo_url',
        'c.description',
        'c.head_office',
        'c.address',
        'c.kyc_status',
        'c.is_profile_verified',
        'ind.name as industry_name',
        'sc.name as sub_category_name',
        'cs.created_at',
        db.raw(`${businessVerifiedSelectSql('c')} as verified`)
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
      verified: isBusinessVerified(row),
      saved: true,
    }));
  }

  if (type === 'media' || type === 'all') {
    const rows = await db('corporate_saves as cs')
      .innerJoin('reels as r', 'r.id', 'cs.reel_id')
      .innerJoin('corporates as c', 'c.id', 'r.corporate_id')
      .leftJoin('subcategories as sc', 'sc.id', 'c.subcategory_id')
      .leftJoin('users as u', 'u.id', 'c.user_id')
      .where('cs.saver_corporate_id', corporate.id)
      .where('cs.type', 'media')
      .whereNull('r.deleted_at')
      .whereNull('c.deleted_at')
      .where('r.status', 'active')
      .leftJoin('categories as ind', 'ind.id', 'c.category_id')
      .select(
        'r.id',
        'r.corporate_id',
        'r.video_uri',
        'r.creative_type',
        'r.description as reel_description',
        'r.sponsored',
        'r.created_at',
        'c.company_name',
        'c.logo_url',
        'c.description',
        'c.head_office',
        'c.address',
        'sc.name as sub_category_name',
        'ind.name as industry_name',
        'u.email',
        'u.phone'
      )
      .orderBy('cs.id', 'desc');

    const reportedReelIds = await listReportedReelIds(corporate.id);
    result.savedMedia = rows.map((row) =>
      mapReelFeedItem(row, new Set([Number(row.id)]), reportedReelIds)
    );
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

  const target = await applyDiscoverableBusinessFilter(
    db('corporates as c').where('c.id', id).whereNull('c.deleted_at').where('c.status', 'active')
  ).first();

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

function getReelReportReasons() {
  return {
    reasons: REEL_REPORT_REASONS,
    descriptionMaxLength: REEL_REPORT_DESCRIPTION_MAX_LENGTH,
  };
}

async function reportReel({ userId, reelId, payload = {} }) {
  const { user, corporate } = await loadCorporateByUserId(userId);
  const id = Number(reelId);

  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Valid reel id is required', 400);
  }

  const reason = findReelReportReason(payload.reason || payload.reasonKey);
  if (!reason) {
    throw new AppError(
      `reason must be one of: ${REEL_REPORT_REASONS.map((item) => item.key).join(', ')}`,
      400
    );
  }

  const description = String(payload.description || payload.briefDescription || '').trim();
  if (!description) {
    throw new AppError('Brief description is required', 400);
  }
  if (description.length > REEL_REPORT_DESCRIPTION_MAX_LENGTH) {
    throw new AppError(
      `Brief description must be ${REEL_REPORT_DESCRIPTION_MAX_LENGTH} characters or fewer`,
      400
    );
  }

  const reel = await db('reels')
    .where({ id })
    .whereNull('deleted_at')
    .where('status', 'active')
    .first();

  if (!reel) {
    throw new AppError('Reel not found', 404);
  }

  if (Number(reel.corporate_id) === Number(corporate.id)) {
    throw new AppError('You cannot report your own reel', 400);
  }

  const existing = await db('reel_reports')
    .where({
      reel_id: id,
      reporter_corporate_id: corporate.id,
    })
    .first();

  if (existing) {
    throw new AppError('You have already reported this reel', 409);
  }

  const [inserted] = await db('reel_reports')
    .insert({
      reel_id: id,
      reporter_corporate_id: corporate.id,
      reporter_user_id: user.id,
      reason: reason.key,
      description,
      status: 'pending',
    })
    .returning(['id']);

  return {
    reported: true,
    reelId: String(id),
    reportId: String(inserted.id),
    reason: reason.key,
    reasonLabel: reason.label,
    ...REEL_REPORT_THANK_YOU,
  };
}

async function getReelOptions() {
  const [businessTypes, industries, subCategories, states, cities] = await Promise.all([
    db('business_types').where({ status: 'active' }).whereNull('deleted_at').orderBy('display_order', 'asc').orderBy('id', 'asc'),
    db('categories').where({ status: 'active' }).whereNull('deleted_at').orderBy('display_order', 'asc').orderBy('id', 'asc'),
    db('subcategories').where({ status: 'active' }).whereNull('deleted_at').orderBy('display_order', 'asc').orderBy('id', 'asc'),
    db('states').where({ status: 'active' }).whereNull('deleted_at').orderBy('display_order', 'asc').orderBy('id', 'asc'),
    db('cities').where({ status: 'active' }).whereNull('deleted_at').orderBy('display_order', 'asc').orderBy('id', 'asc'),
  ]);

  return {
    placement: 'reel',
    creativeTypes: CREATIVE_TYPES,
    visibilityScopes: VISIBILITY_SCOPES,
    descriptionMaxLength: DESCRIPTION_MAX_LENGTH,
    recommendedCreative: {
      aspectRatio: '9:16',
      width: 1080,
      height: 1920,
      imageFormats: ['JPG', 'PNG', 'WEBP'],
      videoFormats: ['MP4', 'MOV', 'WEBM'],
      videoMaxDurationSeconds: VIDEO_MAX_DURATION_SECONDS,
      videoMaxDurationLabel: '2 minutes',
    },
    businessTypes: BUSINESS_TYPE_TARGETS,
    categories: industries.map((industry) => ({
      ...formatLookup(industry),
      subcategories: subCategories
        .filter((sub) => Number(sub.category_id) === Number(industry.id))
        .map((sub) => formatLookup(sub)),
    })),
    industries: industries.map((industry) => ({
      ...formatLookup(industry),
      subCategories: subCategories
        .filter((sub) => Number(sub.category_id) === Number(industry.id))
        .map((sub) => formatLookup(sub)),
    })),
    states: states.map((state) => ({
      ...formatLookup(state),
      cities: cities
        .filter((city) => Number(city.state_id) === Number(state.id))
        .map((city) => formatLookup(city)),
    })),
    lookupBusinessTypes: businessTypes.map((row) => formatLookup(row)),
    reportReasons: REEL_REPORT_REASONS,
    campaign: {
      currency: 'INR',
      defaultDailyBudget: DEFAULT_DAILY_BUDGET,
      defaultDurationDays: DEFAULT_DURATION_DAYS,
      platformFee: PLATFORM_FEE,
      gstRate: GST_RATE,
      durationPresets: DURATION_PRESETS.map((days) => ({
        days,
        label: `${days} Day${days === 1 ? '' : 's'}`,
        totalAmount: money(DEFAULT_DAILY_BUDGET * days),
      })),
    },
  };
}

function secondsFromMediaHeader(buffer, typeAt) {
  if (typeAt < 0 || typeAt + 24 > buffer.length) return null;
  const version = buffer[typeAt + 4];
  if (version !== 0 && version !== 1) return null;

  let timescale = 0;
  let duration = 0;
  if (version === 0) {
    timescale = buffer.readUInt32BE(typeAt + 16);
    duration = buffer.readUInt32BE(typeAt + 20);
  } else if (typeAt + 40 <= buffer.length) {
    timescale = buffer.readUInt32BE(typeAt + 24);
    const high = buffer.readUInt32BE(typeAt + 28);
    const low = buffer.readUInt32BE(typeAt + 32);
    duration = high * 2 ** 32 + low;
  }

  if (!timescale || !duration) return null;
  const seconds = duration / timescale;
  if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 60 * 60 * 12) return null;
  return seconds;
}

function durationFromContainerBuffer(buffer) {
  for (const label of ['mvhd', 'mdhd']) {
    let from = 0;
    while (from < buffer.length) {
      const at = buffer.indexOf(label, from);
      if (at < 0) break;
      const seconds = secondsFromMediaHeader(buffer, at);
      if (seconds) return seconds;
      from = at + 4;
    }
  }
  return null;
}

function readContainerDurationSeconds(filePath) {
  let fd;
  try {
    const size = fs.statSync(filePath).size;
    if (!size) return null;
    fd = fs.openSync(filePath, 'r');
    const headLength = Math.min(size, 1024 * 1024);
    const head = Buffer.alloc(headLength);
    fs.readSync(fd, head, 0, headLength, 0);
    const headDuration = durationFromContainerBuffer(head);
    if (headDuration) return headDuration;
    if (size <= headLength) return null;

    const tailLength = Math.min(size, 2 * 1024 * 1024);
    const tail = Buffer.alloc(tailLength);
    fs.readSync(fd, tail, 0, tailLength, size - tailLength);
    return durationFromContainerBuffer(tail);
  } catch {
    return null;
  } finally {
    if (fd != null) fs.closeSync(fd);
  }
}

async function readVideoDurationSeconds(filePath) {
  const containerDuration = readContainerDurationSeconds(filePath);
  if (containerDuration) return containerDuration;

  try {
    const { parseFile } = await import('music-metadata');
    const metadata = await parseFile(filePath, { duration: true });
    const seconds = Number(metadata?.format?.duration);
    return Number.isFinite(seconds) && seconds > 0 ? seconds : null;
  } catch {
    return null;
  }
}

async function assertReelVideoDuration(file, storedPath) {
  if (!file?.path) {
    throw new AppError('Unable to read uploaded video', 400);
  }

  const durationSeconds = await readVideoDurationSeconds(file.path);
  if (durationSeconds == null) {
    return null;
  }

  if (durationSeconds > VIDEO_MAX_DURATION_SECONDS + 0.25) {
    deleteLocalNetworkingReel(storedPath);
    const minutes = Math.floor(durationSeconds / 60);
    const seconds = Math.round(durationSeconds % 60);
    throw new AppError(
      `Video must be 2 minutes or less (received ${minutes}:${String(seconds).padStart(2, '0')})`,
      400
    );
  }

  return Math.round(durationSeconds * 100) / 100;
}

async function uploadReelCreative({ file, req }) {
  if (!file) {
    throw new AppError('Creative file is required', 400);
  }

  const creativeType = creativeTypeFromMime(file.mimetype);
  if (!creativeType) {
    throw new AppError('Creative must be an image or video', 400);
  }

  const storedPath = buildNetworkingReelUrl(req, file.filename);
  const uri = resolvePublicUploadUrl(storedPath, req) || storedPath;

  let durationSeconds = null;
  if (creativeType === 'video') {
    durationSeconds = await assertReelVideoDuration(file, storedPath);
  }

  return {
    placement: 'reel',
    creativeType,
    ...mediaFieldsForCreative(creativeType, uri),
    storedPath,
    mimeType: file.mimetype,
    originalName: file.originalname || null,
    size: file.size || null,
    durationSeconds,
  };
}

async function previewReel({ userId, payload }) {
  const { user, corporate } = await loadCorporateByUserId(userId);
  const description =
    payload?.description !== undefined ? parseDescription(payload.description) : corporate.description || null;
  const mediaUri = payload?.mediaUri
    ? resolvePublicUploadUrl(toStoredUploadPath(payload.mediaUri) || payload.mediaUri)
    : null;
  const creativeType = CREATIVE_TYPES.includes(String(payload?.creativeType || '').trim())
    ? String(payload.creativeType).trim()
    : mediaUri
      ? 'video'
      : null;

  const [industry, subCategory] = await Promise.all([
    corporate.category_id
      ? db('categories').where({ id: corporate.category_id }).whereNull('deleted_at').first()
      : null,
    corporate.subcategory_id
      ? db('subcategories').where({ id: corporate.subcategory_id }).whereNull('deleted_at').first()
      : null,
  ]);

  return {
    placement: 'reel',
    step: 'preview',
    creativeType,
    ...mediaFieldsForCreative(creativeType, mediaUri),
    sponsored: true,
    company: corporate.company_name,
    logo: resolvePublicUploadUrl(corporate.logo_url) || corporate.logo_url,
    category: subCategory?.name || industry?.name || null,
    postedAgo: 'just now',
    description,
    location: locationFromCorporate(corporate),
    contact: user.phone || null,
    email: user.email || null,
  };
}

async function estimateProjectedRank({ dailyBudget, paidAmount = 0, excludeReelId = null }) {
  const today = todayIsoDate();
  const budget = money(dailyBudget);
  const paid = money(paidAmount);

  await expireCompletedReelCampaigns();

  let query = db('reels')
    .where({ status: 'active', payment_status: 'paid' })
    .whereNull('deleted_at')
    .andWhere(function openOrCurrent() {
      this.whereNull('ends_on').orWhere('ends_on', '>=', today);
    })
    .andWhere(function higherRanked() {
      this.where('daily_budget', '>', budget).orWhere(function sameBudgetHigherPaid() {
        this.where('daily_budget', budget).andWhere('paid_amount', '>', paid);
      });
    });

  if (excludeReelId) {
    query = query.andWhere('id', '!=', excludeReelId);
  }

  const higher = await query.count('* as count').first();
  return Number(higher?.count || 0) + 1;
}

async function estimateCampaign({ payload }) {
  const estimate = buildEstimate({
    dailyBudget: payload?.dailyBudget,
    durationDays: payload?.durationDays,
  });

  const excludeReelId = payload?.campaignId || payload?.reelId || payload?.id || null;
  const parsedExclude =
    excludeReelId !== null && excludeReelId !== undefined && excludeReelId !== ''
      ? parsePositiveInt(excludeReelId, 'campaignId')
      : null;

  const rank = await estimateProjectedRank({
    dailyBudget: estimate.dailyBudget,
    paidAmount: estimate.payment.totalPayable,
    excludeReelId: parsedExclude,
  });

  return {
    placement: 'reel',
    ...estimate,
    rank,
    note: 'Estimated rank based on daily budget among currently active paid reels. Final rank is set after payment.',
  };
}

function mapCampaignRow(row, extras = {}) {
  const creativeType = row.creative_type || 'video';
  const reelId = String(row.id || row.reel_id);
  return {
    id: reelId,
    reelId,
    placement: 'reel',
    status: row.status || row.campaign_status,
    creativeType,
    ...mediaFieldsForCreative(creativeType, row.video_uri),
    description: row.reel_description || row.description || null,
    sponsored: true,
    visibilityScope: row.visibility_scope || 'public',
    communityId: row.community_id != null ? String(row.community_id) : null,
    targeting: {
      businessType: row.business_type || null,
      categoryId: row.category_id ? Number(row.category_id) : null,
      category: row.category_name || row.industry_name || null,
      industryId: row.category_id ? Number(row.category_id) : null,
      industry: row.category_name || row.industry_name || null,
      subcategoryId: row.subcategory_id ? Number(row.subcategory_id) : null,
      subcategory: row.subcategory_name || row.sub_category_name || null,
      stateId: row.state_id ? Number(row.state_id) : null,
      state: row.state_name || null,
      cityId: row.city_id ? Number(row.city_id) : null,
      city: row.city_name || null,
    },
    campaign: {
      dailyBudget: money(row.daily_budget),
      durationDays: Number(row.duration_days || 0),
      totalAmount: money(row.total_amount),
      currency: 'INR',
      startsOn: toIsoDate(row.starts_on),
      endsOn: toIsoDate(row.ends_on),
    },
    payment: {
      status: row.payment_status || 'pending',
      platformFee: money(row.platform_fee),
      gstAmount: money(row.gst_amount),
      totalPayable: money(row.payable_amount ?? row.total_amount),
      paidAmount: money(row.paid_amount),
      paidAt: row.paid_at || null,
    },
    rank: row.rank != null ? Number(row.rank) : null,
    createdAt: row.created_at,
    ...extras,
  };
}

function parseVisibilityScope(value) {
  const scope = String(value || 'public').trim().toLowerCase();
  if (!VISIBILITY_SCOPES.some((item) => item.key === scope)) {
    throw new AppError('visibilityScope must be public or community', 400);
  }
  return scope;
}

async function createCommunityOnlyReel({ userId, corporate, payload, storedPath, creativeType }) {
  const communityId = parsePositiveInt(
    payload?.communityId || payload?.community_id,
    'communityId'
  );
  await communitiesService.assertCommunityContentPublisher(corporate.id, communityId);

  const description = parseDescription(payload?.description);

  const hasBusinessType =
    payload?.businessType !== undefined &&
    payload?.businessType !== null &&
    String(payload.businessType).trim() !== '';
  const businessType = hasBusinessType ? parseBusinessTypeTarget(payload.businessType) : null;

  const industryId = parseOptionalFk(payload?.categoryId || payload?.industryId, 'categoryId');
  const subCategoryId = parseOptionalFk(
    payload?.subcategoryId || payload?.subCategoryId,
    'subcategoryId'
  );
  const stateId = parseOptionalFk(payload?.stateId, 'stateId');
  const cityId = parseOptionalFk(payload?.cityId || payload?.coverageId, 'cityId');

  if (industryId || subCategoryId || stateId || cityId) {
    await resolveTargetLookups({ industryId, subCategoryId, stateId, cityId });
  }

  const hasBudget =
    payload?.dailyBudget !== undefined &&
    payload?.dailyBudget !== null &&
    String(payload.dailyBudget).trim() !== '';
  const hasDuration =
    payload?.durationDays !== undefined &&
    payload?.durationDays !== null &&
    String(payload.durationDays).trim() !== '';

  let campaignFields = {};
  if (hasBudget || hasDuration) {
    const estimate = buildEstimate({
      dailyBudget: hasBudget ? payload.dailyBudget : undefined,
      durationDays: hasDuration ? payload.durationDays : undefined,
    });
    campaignFields = {
      daily_budget: estimate.dailyBudget,
      duration_days: estimate.durationDays,
      starts_on: estimate.startsOn,
      ends_on: estimate.endsOn,
      total_amount: estimate.totalAmount,
    };
  }

  const [reel] = await db('reels')
    .insert({
      corporate_id: corporate.id,
      video_uri: storedPath,
      creative_type: creativeType,
      description,
      source: 'corporate',
      sponsored: true,
      status: 'active',
      visibility_scope: 'community',
      community_id: communityId,
      business_type: businessType,
      category_id: industryId,
      subcategory_id: subCategoryId,
      state_id: stateId,
      city_id: cityId,
      ...campaignFields,
      payment_status: null,
      created_by: userId,
      updated_by: userId,
    })
    .returning(['id']);

  notificationsService.queueReelCategoryAudience(reel.id);

  const details = await getMyReelCampaign({
    userId,
    campaignId: reel.id,
  });

  return {
    ...details,
    message: 'Community reel posted successfully',
  };
}

async function createReelCampaign({ userId, payload, file, req }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const visibilityScope = parseVisibilityScope(payload?.visibilityScope || payload?.visibility);

  const uploadedFile = file || pickNetworkingReelFile(req);
  let storedPath = null;
  let creativeType = String(payload?.creativeType || '').trim();

  if (uploadedFile) {
    const uploaded = await uploadReelCreative({ file: uploadedFile, req });
    storedPath = uploaded.storedPath;
    creativeType = uploaded.creativeType;
  } else {
    const mediaUri = String(payload?.mediaUri || payload?.videoUri || payload?.mediaUrl || '').trim();
    storedPath = toStoredUploadPath(mediaUri) || mediaUri || null;
  }

  if (!storedPath) {
    throw new AppError('Upload a reel file in the form field named file', 400);
  }

  if (!CREATIVE_TYPES.includes(creativeType)) {
    creativeType = creativeTypeFromMime(uploadedFile?.mimetype) || 'video';
  }

  if (visibilityScope === 'community') {
    return createCommunityOnlyReel({
      userId,
      corporate,
      payload,
      storedPath,
      creativeType,
    });
  }

  await expireCompletedReelCampaigns(db, corporate.id);

  const activeCampaign = await findActiveReelCampaign(corporate.id);
  if (activeCampaign) {
    throw new AppError(
      'You already have an active reel. You can add another after the current campaign ends.',
      409
    );
  }

  const unpaidCampaign = await db('reels')
    .where({ corporate_id: corporate.id, status: 'pending_payment' })
    .whereNull('deleted_at')
    .andWhere(function publicScopeOnly() {
      this.whereNull('visibility_scope').orWhere('visibility_scope', 'public');
    })
    .first();
  if (unpaidCampaign) {
    throw new AppError(
      'You have a reel waiting for payment. Complete payment or delete it before creating another.',
      409
    );
  }

  const description = parseDescription(payload?.description);
  const businessType = parseBusinessTypeTarget(payload?.businessType);
  const industryId = parseOptionalFk(payload?.categoryId || payload?.industryId, 'categoryId');
  const subCategoryId = parseOptionalFk(
    payload?.subcategoryId || payload?.subCategoryId,
    'subcategoryId'
  );
  const stateId = parseOptionalFk(payload?.stateId, 'stateId');
  const cityId = parseOptionalFk(payload?.cityId || payload?.coverageId, 'cityId');

  if (!industryId) {
    throw new AppError('categoryId is required', 400);
  }

  if (!stateId) {
    throw new AppError('stateId is required', 400);
  }

  await resolveTargetLookups({ industryId, subCategoryId, stateId, cityId });

  const estimate = buildEstimate({
    dailyBudget: payload?.dailyBudget,
    durationDays: payload?.durationDays,
  });

  const created = await db.transaction(async (trx) => {
    const [reel] = await trx('reels')
      .insert({
        corporate_id: corporate.id,
        video_uri: storedPath,
        creative_type: creativeType,
        description,
        source: 'corporate',
        sponsored: true,
        status: 'pending_payment',
        visibility_scope: 'public',
        community_id: null,
        business_type: businessType,
        category_id: industryId,
        subcategory_id: subCategoryId,
        state_id: stateId,
        city_id: cityId,
        daily_budget: estimate.dailyBudget,
        duration_days: estimate.durationDays,
        starts_on: estimate.startsOn,
        ends_on: estimate.endsOn,
        total_amount: estimate.totalAmount,
        platform_fee: estimate.payment.platformFee,
        gst_amount: estimate.payment.gstAmount,
        payable_amount: estimate.payment.totalPayable,
        paid_amount: 0,
        payment_status: 'pending',
        paid_at: null,
        rank: null,
        created_by: userId,
        updated_by: userId,
      })
      .returning(['id']);

    return { reelId: reel.id };
  });

  const checkout = await paymentsService.createPaymentCheckout({
    userId,
    purpose: 'reel_campaign',
    referenceId: String(created.reelId),
    amountRupees: estimate.payment.totalPayable,
    receipt: `reel_${created.reelId}`,
    notes: { purpose: 'reel_campaign', reelId: String(created.reelId), action: 'activate' },
    meta: {
      action: 'activate',
      reelId: created.reelId,
      payableAmount: estimate.payment.totalPayable,
    },
  });

  const details = await getMyReelCampaign({
    userId,
    campaignId: created.reelId,
  });

  return {
    ...details,
    payment: checkout,
    amountDue: estimate.payment.totalPayable,
    message: 'Campaign saved. Complete payment to activate it.',
  };
}

async function updateCampaignBid({ userId, campaignId, payload, file, req }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const id = parsePositiveInt(campaignId, 'campaign id');
  const existing = await db('reels')
    .where({ id, corporate_id: corporate.id })
    .whereNull('deleted_at')
    .first();

  if (!existing) {
    throw new AppError('Reel campaign not found', 404);
  }

  const awaitingPayment = existing.status === 'pending_payment';

  if (!awaitingPayment && existing.status !== 'active') {
    throw new AppError('Only an active campaign can be updated', 400);
  }

  const currentScope = existing.visibility_scope || 'public';
  const isCommunity = currentScope === 'community';

  if (!isCommunity && !awaitingPayment && existing.payment_status !== 'paid') {
    throw new AppError('Only an active paid campaign can be updated', 400);
  }

  const hasBudgetUpdate =
    payload?.dailyBudget !== undefined &&
    payload?.dailyBudget !== null &&
    String(payload.dailyBudget).trim() !== '';
  const hasDurationUpdate =
    payload?.durationDays !== undefined &&
    payload?.durationDays !== null &&
    String(payload.durationDays).trim() !== '';
  const hasDescription = payload?.description !== undefined;
  const hasBusinessType =
    payload?.businessType !== undefined &&
    payload?.businessType !== null &&
    String(payload.businessType).trim() !== '';
  const hasCategory = payload?.categoryId !== undefined || payload?.industryId !== undefined;
  const hasSubcategory =
    payload?.subcategoryId !== undefined || payload?.subCategoryId !== undefined;
  const hasState = payload?.stateId !== undefined;
  const hasCity = payload?.cityId !== undefined || payload?.coverageId !== undefined;
  const hasVisibility =
    payload?.visibilityScope !== undefined || payload?.visibility !== undefined;
  const hasCommunityId =
    payload?.communityId !== undefined || payload?.community_id !== undefined;

  const uploadedFile = file || pickNetworkingReelFile(req);
  const hasFile = Boolean(uploadedFile);

  const hasTargetingUpdate =
    hasDescription || hasBusinessType || hasCategory || hasSubcategory || hasState || hasCity;
  const hasVisibilityUpdate = hasVisibility || hasCommunityId;

  if (
    !hasBudgetUpdate &&
    !hasDurationUpdate &&
    !hasTargetingUpdate &&
    !hasVisibilityUpdate &&
    !hasFile
  ) {
    throw new AppError(
      'Provide one or more fields to update: file, description, businessType, categoryId, subcategoryId, stateId, cityId, dailyBudget, durationDays, visibilityScope, communityId',
      400
    );
  }

  const patch = {
    updated_by: userId,
    updated_at: db.fn.now(),
  };

  let amountDue = 0;
  let nextScope = currentScope;

  if (hasVisibility) {
    nextScope = parseVisibilityScope(payload?.visibilityScope || payload?.visibility);
    patch.visibility_scope = nextScope;
  }

  if (nextScope === 'community') {
    const communityId = hasCommunityId
      ? parsePositiveInt(payload?.communityId || payload?.community_id, 'communityId')
      : existing.community_id
        ? Number(existing.community_id)
        : null;

    if (!communityId) {
      throw new AppError('communityId is required when visibilityScope=community', 400);
    }

    await communitiesService.assertCommunityContentPublisher(corporate.id, communityId);
    patch.community_id = communityId;
    if (awaitingPayment) {
      patch.status = 'active';
    }

    // Community reels are not sponsored-feed campaigns: drop payment/rank only.
    // Keep (or update) targeting + budget fields from the request.
    if (hasVisibility && nextScope === 'community' && currentScope === 'public') {
      Object.assign(patch, {
        payment_status: null,
        platform_fee: null,
        gst_amount: null,
        payable_amount: null,
        paid_amount: null,
        paid_at: null,
        rank: null,
      });
    }
  } else if (hasVisibility && nextScope === 'public') {
    patch.community_id = null;

    if (currentScope === 'community') {
      await expireCompletedReelCampaigns(db, corporate.id);
      const activeCampaign = await findActiveReelCampaign(corporate.id);
      if (activeCampaign && Number(activeCampaign.id) !== Number(id)) {
        throw new AppError(
          'You already have an active public reel. You can switch this one after the current campaign ends.',
          409
        );
      }
    }
  } else if (hasCommunityId && nextScope === 'public') {
    throw new AppError('communityId is only used when visibilityScope=community', 400);
  }

  if (hasFile) {
    const uploaded = await uploadReelCreative({ file: uploadedFile, req });
    patch.video_uri = uploaded.storedPath;
    patch.creative_type = uploaded.creativeType;
  }

  const effectiveIsCommunity = nextScope === 'community';
  const currentBudget = money(existing.daily_budget);
  const currentDuration = Number(existing.duration_days || DEFAULT_DURATION_DAYS);
  const isFirstPublicActivation =
    !effectiveIsCommunity &&
    (currentScope === 'community' || existing.payment_status !== 'paid');

  let nextBudget = currentBudget;
  let nextDuration = currentDuration;
  if (hasBudgetUpdate) {
    nextBudget = parseDailyBudget(payload.dailyBudget);
  }
  if (hasDurationUpdate) {
    nextDuration = parseDurationDays(payload.durationDays);
  }

  const budgetChanged = hasBudgetUpdate && nextBudget !== currentBudget;
  const durationChanged = hasDurationUpdate && nextDuration !== currentDuration;

  if (!effectiveIsCommunity && !isFirstPublicActivation) {
    if (budgetChanged && nextBudget < currentBudget) {
      throw new AppError('New daily budget must be higher than the current bid', 400);
    }
    if (durationChanged && nextDuration < currentDuration) {
      throw new AppError('Duration cannot be reduced on a bid update', 400);
    }
  }

  // Same dailyBudget / durationDays as the live campaign is an ad edit, not a bid change.
  const applyBidUpdate = effectiveIsCommunity
    ? hasBudgetUpdate || hasDurationUpdate
    : budgetChanged ||
      durationChanged ||
      (isFirstPublicActivation && (hasBudgetUpdate || hasDurationUpdate));

  let pendingPublicBid = null;

  if (applyBidUpdate) {
    if (effectiveIsCommunity) {
      const estimate = buildEstimate({
        dailyBudget: hasBudgetUpdate ? nextBudget : existing.daily_budget,
        durationDays: hasDurationUpdate ? nextDuration : existing.duration_days,
      });
      patch.daily_budget = estimate.dailyBudget;
      patch.duration_days = estimate.durationDays;
      patch.starts_on = existing.starts_on || estimate.startsOn;
      patch.ends_on = estimate.endsOn;
      patch.total_amount = estimate.totalAmount;
    } else {
      const estimate = buildEstimate({
        dailyBudget: nextBudget,
        durationDays: nextDuration,
      });
      const alreadyPaid = money(existing.paid_amount);
      amountDue = money(Math.max(0, estimate.payment.totalPayable - alreadyPaid));

      if (awaitingPayment) {
        Object.assign(patch, {
          daily_budget: estimate.dailyBudget,
          duration_days: estimate.durationDays,
          starts_on: estimate.startsOn,
          ends_on: estimate.endsOn,
          total_amount: estimate.totalAmount,
          platform_fee: estimate.payment.platformFee,
          gst_amount: estimate.payment.gstAmount,
          payable_amount: estimate.payment.totalPayable,
          paid_amount: 0,
          payment_status: 'pending',
          status: 'pending_payment',
          rank: null,
        });
        amountDue = estimate.payment.totalPayable;
        pendingPublicBid = {
          action: 'activate',
          dailyBudget: estimate.dailyBudget,
          durationDays: estimate.durationDays,
          payableAmount: estimate.payment.totalPayable,
          amountDue,
        };
      } else if (amountDue <= 0) {
        Object.assign(patch, {
          daily_budget: estimate.dailyBudget,
          duration_days: estimate.durationDays,
          starts_on: existing.starts_on || estimate.startsOn,
          ends_on: estimate.endsOn,
          total_amount: estimate.totalAmount,
          platform_fee: estimate.payment.platformFee,
          gst_amount: estimate.payment.gstAmount,
          payable_amount: estimate.payment.totalPayable,
          paid_amount: alreadyPaid,
          payment_status: 'paid',
        });
      } else {
        pendingPublicBid = {
          dailyBudget: estimate.dailyBudget,
          durationDays: estimate.durationDays,
          startsOn: existing.starts_on || estimate.startsOn,
          endsOn: estimate.endsOn,
          totalAmount: estimate.totalAmount,
          platformFee: estimate.payment.platformFee,
          gstAmount: estimate.payment.gstAmount,
          payableAmount: estimate.payment.totalPayable,
          paidAmount: money(alreadyPaid + amountDue),
          amountDue,
        };
        patch.payment_status = existing.payment_status === 'paid' ? 'paid' : 'pending';
      }
    }
  }

  if (
    !effectiveIsCommunity &&
    currentScope === 'community' &&
    existing.payment_status !== 'paid' &&
    !pendingPublicBid
  ) {
    throw new AppError('dailyBudget is required to pay when switching this reel to public', 400);
  }

  if (hasDescription) {
    patch.description = parseDescription(payload.description);
  }

  if (hasBusinessType) {
    patch.business_type = parseBusinessTypeTarget(payload.businessType);
  }

  let industryId = existing.category_id;
  let subCategoryId = existing.subcategory_id;
  let stateId = existing.state_id;
  let cityId = existing.city_id;

  if (hasCategory) {
    industryId = parseOptionalFk(payload?.categoryId || payload?.industryId, 'categoryId');
    if (!industryId) {
      throw new AppError('categoryId is required when provided', 400);
    }
    patch.category_id = industryId;
  }
  if (hasSubcategory) {
    subCategoryId = parseOptionalFk(
      payload?.subcategoryId || payload?.subCategoryId,
      'subcategoryId'
    );
    patch.subcategory_id = subCategoryId;
  }
  if (hasState) {
    stateId = parseOptionalFk(payload?.stateId, 'stateId');
    if (!stateId) {
      throw new AppError('stateId is required when provided', 400);
    }
    patch.state_id = stateId;
  }
  if (hasCity) {
    cityId = parseOptionalFk(payload?.cityId || payload?.coverageId, 'cityId');
    patch.city_id = cityId;
  }

  if (hasCategory || hasSubcategory || hasState || hasCity) {
    await resolveTargetLookups({
      industryId: industryId != null ? Number(industryId) : null,
      subCategoryId: subCategoryId != null ? Number(subCategoryId) : null,
      stateId: stateId != null ? Number(stateId) : null,
      cityId: cityId != null ? Number(cityId) : null,
    });
  }

  await db.transaction(async (trx) => {
    await trx('reels').where({ id }).update(patch);
    if (!effectiveIsCommunity && applyBidUpdate && !pendingPublicBid) {
      await recalculateActiveReelCampaignRanks(trx);
    } else if (hasVisibility && nextScope === 'community' && currentScope === 'public') {
      await recalculateActiveReelCampaignRanks(trx);
    }
  });

  if (patch.status === 'active' && existing.status !== 'active') {
    notificationsService.queueReelCategoryAudience(id);
  }

  const details = await getMyReelCampaign({ userId, campaignId: id });

  let payment = null;
  if (pendingPublicBid) {
    const action = pendingPublicBid.action || 'raise_bid';
    payment = await paymentsService.createPaymentCheckout({
      userId,
      purpose: 'reel_campaign',
      referenceId: String(id),
      amountRupees: pendingPublicBid.amountDue,
      receipt: action === 'activate' ? `reel_${id}` : `reel_bid_${id}`,
      notes: { purpose: 'reel_campaign', reelId: String(id), action },
      meta: {
        action,
        reelId: Number(id),
        ...pendingPublicBid,
      },
    });
  } else if (awaitingPayment && !effectiveIsCommunity) {
    const payable = money(existing.payable_amount);
    amountDue = payable;
    payment = await paymentsService.createPaymentCheckout({
      userId,
      purpose: 'reel_campaign',
      referenceId: String(id),
      amountRupees: payable,
      receipt: `reel_${id}`,
      notes: { purpose: 'reel_campaign', reelId: String(id), action: 'activate' },
      meta: {
        action: 'activate',
        reelId: Number(id),
        payableAmount: payable,
      },
    });
  }

  return {
    ...details,
    amountDue,
    payment,
    message: payment
      ? awaitingPayment
        ? 'Complete payment to post this campaign'
        : 'Complete payment to update the bid'
      : 'Campaign updated successfully',
  };
}

function myCampaignsBaseQuery(corporateId) {
  return db('reels as r')
    .leftJoin('categories as ind', 'ind.id', 'r.category_id')
    .leftJoin('subcategories as sc', 'sc.id', 'r.subcategory_id')
    .leftJoin('states as st', 'st.id', 'r.state_id')
    .leftJoin('cities as city', 'city.id', 'r.city_id')
    .where('r.corporate_id', corporateId)
    .whereNull('r.deleted_at')
    .andWhere(function ownedCampaigns() {
      this.whereNotNull('r.payment_status').orWhere('r.visibility_scope', 'community');
    })
    .select(
      'r.id',
      'r.id as reel_id',
      'r.status',
      'r.business_type',
      'r.category_id',
      'r.subcategory_id',
      'r.state_id',
      'r.city_id',
      'r.daily_budget',
      'r.duration_days',
      'r.starts_on',
      'r.ends_on',
      'r.total_amount',
      'r.rank',
      'r.platform_fee',
      'r.gst_amount',
      'r.payable_amount',
      'r.paid_amount',
      'r.payment_status',
      'r.paid_at',
      'r.video_uri',
      'r.creative_type',
      'r.description as reel_description',
      'r.visibility_scope',
      'r.community_id',
      'r.created_at',
      'ind.name as category_name',
      'ind.name as industry_name',
      'sc.name as subcategory_name',
      'sc.name as sub_category_name',
      'st.name as state_name',
      'city.name as city_name'
    );
}

async function listMyReels({ userId, query }) {
  const { corporate } = await loadCorporateByUserId(userId);
  await expireCompletedReelCampaigns(db, corporate.id);

  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 20), 1);
  const offset = (page - 1) * limit;

  const totalResult = await db('reels')
    .where({ corporate_id: corporate.id })
    .whereNull('deleted_at')
    .andWhere(function ownedCampaigns() {
      this.whereNotNull('payment_status').orWhere('visibility_scope', 'community');
    })
    .count('* as count')
    .first();
  const rows = await myCampaignsBaseQuery(corporate.id).orderBy('r.id', 'desc').limit(limit).offset(offset);

  return {
    items: rows.map((row) => mapCampaignRow(row)),
    pagination: {
      page,
      limit,
      total: Number(totalResult.count || 0),
    },
  };
}

async function getMyReelCampaign({ userId, campaignId }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const id = parsePositiveInt(campaignId, 'campaign id');
  let row = await myCampaignsBaseQuery(corporate.id).where('r.id', id).first();

  if (!row) {
    throw new AppError('Reel campaign not found', 404);
  }

  if (row.rank == null && row.status === 'active' && row.payment_status === 'paid') {
    await recalculateActiveReelCampaignRanks();
    row = await myCampaignsBaseQuery(corporate.id).where('r.id', id).first();
  }

  return mapCampaignRow(row);
}

async function deleteReel({ userId, reelId }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const id = parsePositiveInt(reelId, 'reel id');

  await expireCompletedReelCampaigns(db, corporate.id);

  const existing = await db('reels')
    .where({ id, corporate_id: corporate.id })
    .whereNull('deleted_at')
    .first();

  if (!existing) {
    throw new AppError('Reel not found', 404);
  }

  if (!['completed', 'pending_payment'].includes(String(existing.status || '').toLowerCase())) {
    throw new AppError('Only completed ads, or ads waiting for payment, can be deleted', 400);
  }

  await db('reels')
    .where({ id })
    .update({
      status: 'cancelled',
      rank: null,
      deleted_at: db.fn.now(),
      updated_by: userId,
      updated_at: db.fn.now(),
    });

  await db('razorpay_payments')
    .where({ purpose: 'reel_campaign', reference_id: String(id), status: 'created' })
    .update({ status: 'cancelled', updated_at: db.fn.now() });

  return {
    id: String(id),
    deleted: true,
  };
}

async function getReelPerformance({ userId, campaignId }) {
  const campaign = await getMyReelCampaign({ userId, campaignId });
  const today = todayIsoDate();
  const startsOn = campaign.campaign.startsOn;
  const endsOn = campaign.campaign.endsOn;
  const elapsedDays = Math.max(
    1,
    Math.min(
      campaign.campaign.durationDays,
      Math.floor((new Date(`${today}T00:00:00.000Z`) - new Date(`${startsOn}T00:00:00.000Z`)) / 86400000) + 1
    )
  );
  const remainingDays = Math.max(
    0,
    Math.floor((new Date(`${endsOn}T00:00:00.000Z`) - new Date(`${today}T00:00:00.000Z`)) / 86400000)
  );

  const saves = await db('corporate_saves')
    .where({
      type: 'media',
      reel_id: Number(campaign.reelId),
    })
    .count('* as count')
    .first();

  const rank = campaign.rank || (await storedRankForCampaign(campaignId));

  return {
    ...campaign,
    performance: {
      saves: Number(saves?.count || 0),
      daysElapsed: elapsedDays,
      daysRemaining: remainingDays,
      spendToDate: money(campaign.campaign.dailyBudget * Math.min(elapsedDays, campaign.campaign.durationDays)),
      rank,
    },
  };
}

async function fulfillReelPayment(payment) {
  const meta = payment.meta || {};
  const reelId = Number(meta.reelId || payment.reference_id);
  const reel = await db('reels').where({ id: reelId }).whereNull('deleted_at').first();
  if (!reel) {
    throw new AppError('Reel campaign not found', 404);
  }

  if (meta.action === 'raise_bid') {
    await db('reels')
      .where({ id: reelId })
      .update({
        daily_budget: meta.dailyBudget,
        duration_days: meta.durationDays,
        starts_on: reel.starts_on || meta.startsOn,
        ends_on: meta.endsOn,
        total_amount: meta.totalAmount,
        platform_fee: meta.platformFee,
        gst_amount: meta.gstAmount,
        payable_amount: meta.payableAmount,
        paid_amount: meta.paidAmount,
        payment_status: 'paid',
        paid_at: db.fn.now(),
        status: 'active',
        visibility_scope: 'public',
        updated_at: db.fn.now(),
      });
  } else {
    await db('reels')
      .where({ id: reelId })
      .update({
        status: 'active',
        payment_status: 'paid',
        paid_amount: meta.payableAmount || reel.payable_amount,
        paid_at: db.fn.now(),
        updated_at: db.fn.now(),
      });
  }

  await recalculateActiveReelCampaignRanks();

  if (meta.action !== 'raise_bid') {
    notificationsService.queueReelCategoryAudience(reelId);
  }
}

async function startReelPayment({ userId, campaignId }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const id = parsePositiveInt(campaignId, 'campaign id');
  const reel = await db('reels')
    .where({ id, corporate_id: corporate.id })
    .whereNull('deleted_at')
    .first();

  if (!reel) {
    throw new AppError('Reel campaign not found', 404);
  }

  if (reel.status === 'active' && reel.payment_status === 'paid') {
    throw new AppError('This campaign is already paid. Raise the bid to pay the difference.', 400);
  }

  if (reel.status !== 'pending_payment') {
    throw new AppError('This campaign is not waiting for payment', 400);
  }

  const checkout = await paymentsService.createPaymentCheckout({
    userId,
    purpose: 'reel_campaign',
    referenceId: String(id),
    amountRupees: money(reel.payable_amount),
    receipt: `reel_${id}`,
    notes: { purpose: 'reel_campaign', reelId: String(id), action: 'activate' },
    meta: {
      action: 'activate',
      reelId: id,
      payableAmount: money(reel.payable_amount),
    },
  });

  const details = await getMyReelCampaign({ userId, campaignId: id });
  return {
    ...details,
    payment: checkout,
    amountDue: money(reel.payable_amount),
    message: 'Complete payment to activate this campaign',
  };
}

async function verifyReelPayment({ userId, campaignId, payload }) {
  const { corporate } = await loadCorporateByUserId(userId);
  const id = parsePositiveInt(campaignId, 'campaign id');
  const reel = await db('reels')
    .where({ id, corporate_id: corporate.id })
    .whereNull('deleted_at')
    .first();
  if (!reel) {
    throw new AppError('Reel campaign not found', 404);
  }

  await paymentsService.verifyCheckout({
    userId,
    orderId: payload?.razorpayOrderId || payload?.razorpay_order_id,
    paymentId: payload?.razorpayPaymentId || payload?.razorpay_payment_id,
    signature: payload?.razorpaySignature || payload?.razorpay_signature,
  });

  const details = await getMyReelCampaign({ userId, campaignId: id });
  return {
    ...details,
    message: 'Payment captured and campaign updated',
  };
}

module.exports = {
  createReelCampaign,
  deleteReel,
  estimateCampaign,
  getBusinessDetails,
  getMyReelCampaign,
  getReelOptions,
  getReelPerformance,
  getReelReportReasons,
  reportReel,
  listBusinesses,
  listMyReels,
  listReels,
  listSaved,
  previewReel,
  saveBusiness,
  saveReel,
  unsaveBusiness,
  unsaveReel,
  updateCampaignBid,
  startReelPayment,
  verifyReelPayment,
  fulfillReelPayment,
  uploadReelCreative,
};
