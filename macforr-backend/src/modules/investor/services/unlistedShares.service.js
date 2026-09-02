const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');
const { getCompanyDetails } = require('../../admin/services/companiesService');
const {
  getUnlistedShareDetails,
  listUnlistedShares,
  loadPricingTiers,
} = require('../../admin/services/unlistedSharesService');

async function getLatestInsightForUnlistedShare({ unlistedShareId, companyId }) {
  let query = db('insights as i')
    .where('i.status', 'published')
    .whereNull('i.deleted_at')
    .orderBy('i.is_featured', 'desc')
    .orderBy('i.published_at', 'desc')
    .orderBy('i.id', 'desc');

  if (unlistedShareId && companyId) {
    query = query.andWhere(function () {
      this.where('i.unlisted_share_id', unlistedShareId).orWhere('i.unlisted_company_id', companyId);
    });
  } else if (unlistedShareId) {
    query = query.andWhere('i.unlisted_share_id', unlistedShareId);
  } else if (companyId) {
    query = query.andWhere('i.unlisted_company_id', companyId);
  } else {
    return null;
  }

  const row = await query
    .select(
      'i.id',
      'i.title',
      'i.summary',
      'i.article_url',
      'i.thumbnail_url',
      'i.published_at',
      'i.is_featured'
    )
    .first();

  if (!row) {
    return null;
  }

  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    articleUrl: row.article_url,
    thumbnailUrl: row.thumbnail_url,
    publishedAt: row.published_at,
    isFeatured: Boolean(row.is_featured),
  };
}

async function listInvestorUnlistedShares({ query }) {
  const search = String(query.search || query.q || query.name || '').trim();

  const data = await listUnlistedShares({
    query: {
      ...query,
      search,
      status: 'active',
    },
  });

  return {
    search: data.search,
    items: data.items.map((share) => ({
      id: share.id,
      type: share.type,
      name: share.name,
      price: share.price,
      minPurchaseQty: share.minPurchaseQty,
      companyName: share.companyName,
      sectorName: share.sectorName,
      logoUrl: share.companyLogoUrl,
      settlementDate: share.settlementDate,
    })),
    pagination: data.pagination,
  };
}

async function getInvestorUnlistedShareDetail(unlistedShareId) {
  const unlistedShare = await getUnlistedShareDetails(unlistedShareId);

  if (unlistedShare.status !== 'active') {
    throw new AppError('Unlisted share not available', 404);
  }

  let company = null;

  if (unlistedShare.companyId) {
    company = await getCompanyDetails(unlistedShare.companyId);
  }

  const latestInsight = await getLatestInsightForUnlistedShare({
    unlistedShareId: unlistedShare.id,
    companyId: unlistedShare.companyId,
  });

  return {
    unlistedShare,
    company,
    latestInsight,
    shareholdingPattern: unlistedShare.shareholdingPattern || {
      title: 'Shareholding Pattern',
      label: 'OWNERSHIP',
      years: [],
    },
  };
}

async function getInvestorUnlistedSharePricing(unlistedShareId) {
  const share = await db('unlisted_shares')
    .where({ id: unlistedShareId, status: 'active' })
    .whereNull('deleted_at')
    .first();

  if (!share) {
    throw new AppError('Unlisted share not found', 404);
  }

  const pricingTiers = await loadPricingTiers(unlistedShareId);

  return {
    unlistedShareId: share.id,
    name: share.name,
    price: Number(share.price || 0),
    minPurchaseQty: Number(share.min_purchase_qty || 1),
    pricingTiers: pricingTiers.map((tier) => ({
      id: tier.id,
      minQty: Number(tier.min_qty),
      maxQty: tier.max_qty != null ? Number(tier.max_qty) : null,
      ratePerShare: Number(tier.rate_per_share),
    })),
  };
}

async function quoteUnlistedSharePurchase(unlistedShareId, quantity) {
  const qty = Number(quantity);

  if (!qty || qty <= 0) {
    throw new AppError('Valid quantity is required', 400);
  }

  const unlistedShare = await getUnlistedShareDetails(unlistedShareId);

  if (unlistedShare.status !== 'active') {
    throw new AppError('Unlisted share not available', 404);
  }

  if (qty < unlistedShare.minPurchaseQty) {
    throw new AppError(
      `Minimum purchase quantity is ${unlistedShare.minPurchaseQty}`,
      400
    );
  }

  const tiers = (unlistedShare.pricingTiers || [])
    .filter((tier) => tier.isActive !== false)
    .sort((a, b) => b.minQty - a.minQty);

  let appliedTier = null;
  let ratePerShare = unlistedShare.price;

  for (const tier of tiers) {
    const matchesMin = qty >= tier.minQty;
    const matchesMax = tier.maxQty == null || qty <= tier.maxQty;

    if (matchesMin && matchesMax) {
      appliedTier = tier;
      ratePerShare = tier.ratePerShare;
      break;
    }
  }

  const totalAmount = Number((qty * ratePerShare).toFixed(2));

  return {
    unlistedShareId: unlistedShare.id,
    quantity: qty,
    ratePerShare,
    totalAmount,
    settlementDate: unlistedShare.settlementDate,
    appliedTier,
  };
}

function resolveRangeStart(range) {
  const now = new Date();
  const key = String(range || '1M').toUpperCase();
  const start = new Date(now);

  if (key === '1M') start.setMonth(start.getMonth() - 1);
  else if (key === '3M') start.setMonth(start.getMonth() - 3);
  else if (key === '6M') start.setMonth(start.getMonth() - 6);
  else if (key === '1Y') start.setFullYear(start.getFullYear() - 1);
  else if (key === '3Y') start.setFullYear(start.getFullYear() - 3);
  else if (key === '5Y') start.setFullYear(start.getFullYear() - 5);
  else throw new AppError('Invalid range. Use 1M, 3M, 6M, 1Y, 3Y, or 5Y', 400);

  return start.toISOString().slice(0, 10);
}

async function getInvestorUnlistedSharePriceHistory(unlistedShareId, { range = '1M' } = {}) {
  const share = await db('unlisted_shares')
    .where({ id: unlistedShareId, status: 'active' })
    .whereNull('deleted_at')
    .first();

  if (!share) {
    throw new AppError('Unlisted share not available', 404);
  }

  const fromDate = resolveRangeStart(range);
  const rows = await db('unlisted_company_price_history')
    .where({ unlisted_company_id: share.unlisted_company_id })
    .andWhere('recorded_on', '>=', fromDate)
    .modify((queryBuilder) => {
      queryBuilder.andWhere(function () {
        this.where('unlisted_share_id', share.id).orWhereNull('unlisted_share_id');
      });
    })
    .orderBy('recorded_on', 'asc')
    .select(
      'id',
      'recorded_on',
      'price',
      'change_amount',
      'change_percent',
      'unlisted_share_id'
    );

  return {
    unlistedShareId: share.id,
    companyId: share.unlisted_company_id,
    range: String(range).toUpperCase(),
    points: rows.map((row) => ({
      id: row.id,
      recordedOn: row.recorded_on,
      price: Number(row.price),
      changeAmount:
        row.change_amount !== null ? Number(row.change_amount) : null,
      changePercent:
        row.change_percent !== null ? Number(row.change_percent) : null,
      unlistedShareId: row.unlisted_share_id,
    })),
  };
}

module.exports = {
  getInvestorUnlistedShareDetail,
  getInvestorUnlistedSharePriceHistory,
  getInvestorUnlistedSharePricing,
  listInvestorUnlistedShares,
  quoteUnlistedSharePurchase,
};
