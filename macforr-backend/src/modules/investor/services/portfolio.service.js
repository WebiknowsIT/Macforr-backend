const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');
const { resolvePublicUploadUrl } = require('../../../shared/middlewares/upload.middleware');
const { businessVerifiedSelectSql } = require('../../corporate/utils/discoverableBusinessFilter');

const GOLD_HELD_STATUSES = ['confirmed', 'success', 'completed'];
const SHARE_HELD_STATUSES = ['success'];

const TYPE_ALIASES = {
  all: 'all',
  unlisted: 'unlisted_shares',
  unlisted_shares: 'unlisted_shares',
  unlisted_port: 'unlisted_shares',
  gold: 'digital_gold',
  digital_gold: 'digital_gold',
  silver: 'digital_silver',
  digital_silver: 'digital_silver',
  fd: 'fds',
  fds: 'fds',
};

const TYPE_TITLES = {
  all: 'Portfolio',
  unlisted_shares: 'Unlisted Port',
  digital_gold: 'Digital Gold',
  digital_silver: 'Digital Silver',
  fds: "FD's",
};

function money(value) {
  return Number(Number(value || 0).toFixed(2));
}

function gramsLabel(value) {
  const grams = Number(value || 0);
  if (!Number.isFinite(grams)) return '0gm';
  const text = grams.toFixed(4).replace(/\.?0+$/, '');
  return `${text || '0'}gm`;
}

function normalizePortfolioType(value) {
  const filter = String(value || 'all').trim().toLowerCase();
  const type = TYPE_ALIASES[filter];
  if (!type) {
    throw new AppError(
      'type must be all, unlisted_shares, digital_gold, digital_silver, or fds',
      400
    );
  }
  return type;
}

function isVerifiedFlag(value) {
  return value === true || value === 't' || value === 1 || value === '1' || value === 'true';
}

function verificationLabel(verified) {
  return verified ? 'Verified' : 'Unverified';
}

function summarizeHoldings(holdings) {
  return holdings.reduce(
    (totals, holding) => {
      totals.invested = money(totals.invested + Number(holding.invested || 0));
      totals.currentPrice = money(totals.currentPrice + Number(holding.currentValue || 0));
      totals.pnl = money(totals.pnl + Number(holding.pnl || 0));
      return totals;
    },
    { invested: 0, currentPrice: 0, pnl: 0 }
  );
}

function unavailableCard({ key, title, quantityLabel }) {
  return {
    key,
    title,
    available: false,
    message: 'Data not available',
    quantityLabel,
    quantity: null,
    invested: null,
    currentPrice: null,
    pnl: null,
  };
}

async function loadUnlistedSharePositions(userId, req) {
  const rows = await db('transactions as t')
    .leftJoin('unlisted_shares as s', 's.id', 't.unlisted_share_id')
    .leftJoin('unlisted_companies as c', 'c.id', 's.unlisted_company_id')
    .leftJoin('corporates as corp', function joinCorporate() {
      this.on(db.raw('corp.id = COALESCE(s.corporate_id, c.corporate_id)'));
    })
    .where('t.user_id', userId)
    .whereNull('t.deleted_at')
    .where('t.type', 'buy')
    .whereIn('t.status', SHARE_HELD_STATUSES)
    .select(
      's.id as share_id',
      's.name as share_name',
      's.price',
      'c.name as company_name',
      'c.logo_url',
      't.quantity',
      't.amount',
      db.raw(`${businessVerifiedSelectSql('corp')} as verified`)
    );

  const grouped = new Map();

  for (const row of rows) {
    const shareId = row.share_id ? Number(row.share_id) : null;
    const key = shareId || `unknown:${row.share_name || row.company_name || 'holding'}`;
    const qty = Number(row.quantity || 0);
    const amount = Number(row.amount || 0);
    const existing = grouped.get(key) || {
      id: shareId,
      type: 'unlisted_shares',
      name: row.share_name || row.company_name || 'Unlisted share',
      logoUrl: resolvePublicUploadUrl(row.logo_url, req),
      quantity: 0,
      investedRaw: 0,
      rate: Number(row.price || 0),
      verified: isVerifiedFlag(row.verified),
    };

    existing.quantity += qty;
    existing.investedRaw += amount;
    if (!existing.verified && isVerifiedFlag(row.verified)) {
      existing.verified = true;
    }
    grouped.set(key, existing);
  }

  return [...grouped.values()]
    .filter((item) => item.quantity > 0)
    .map((item) => {
      const invested = money(item.investedRaw);
      const rate = item.rate > 0 ? item.rate : item.quantity ? invested / item.quantity : 0;
      const currentValue = money(item.quantity * rate);
      const averagePrice = item.quantity ? money(invested / item.quantity) : 0;

      return {
        id: item.id,
        type: item.type,
        name: item.name,
        logoUrl: item.logoUrl,
        quantity: item.quantity,
        quantityLabel: 'Qty',
        quantityUnit: 'shares',
        averagePrice,
        invested,
        currentValue,
        pnl: money(currentValue - invested),
        verified: item.verified,
        verificationLabel: verificationLabel(item.verified),
      };
    })
    .sort((left, right) => left.name.localeCompare(right.name));
}

async function loadUnlistedSharesHolding(userId, req) {
  const positions = await loadUnlistedSharePositions(userId, req);
  const summary = summarizeHoldings(positions);

  return {
    card: {
      key: 'unlisted_shares',
      title: 'Unlisted Shares',
      available: true,
      quantityLabel: 'No of Shares Bought',
      quantity: positions.reduce((total, item) => total + Number(item.quantity || 0), 0),
      invested: summary.invested,
      currentPrice: summary.currentPrice,
      pnl: summary.pnl,
    },
    positions,
  };
}

async function loadDigitalGoldHolding(userId) {
  const rows = await db('investor_gold_transactions')
    .where({ user_id: userId })
    .whereNull('deleted_at')
    .whereIn('status', GOLD_HELD_STATUSES)
    .select('type', 'gold_amount', 'price');

  let grams = 0;
  let invested = 0;

  for (const row of rows) {
    const amountGrams = Number(row.gold_amount || 0);
    const price = Number(row.price || 0);
    if (row.type === 'sell') {
      grams -= amountGrams;
      invested -= price;
    } else {
      grams += amountGrams;
      invested += price;
    }
  }

  if (grams < 0) grams = 0;
  if (invested < 0) invested = 0;

  const investedAmount = money(invested);
  const gramsValue = Number(grams.toFixed(4));
  const averagePrice = gramsValue > 0 ? money(investedAmount / gramsValue) : 0;
  const safegoldUser = await db('investor_safegold_users')
    .where({ user_id: userId })
    .whereNull('deleted_at')
    .first();
  const verified = Boolean(safegoldUser);

  return {
    card: {
      key: 'digital_gold',
      title: 'Digital Gold',
      available: true,
      quantityLabel: 'Total Weight',
      quantity: gramsLabel(gramsValue),
      grams: gramsValue,
      invested: investedAmount,
      currentPrice: investedAmount,
      pnl: 0,
    },
    position: {
      id: 'digital_gold',
      type: 'digital_gold',
      name: 'Digital Gold',
      logoUrl: null,
      quantity: gramsValue,
      quantityLabel: 'Qty',
      quantityUnit: 'gm',
      quantityText: gramsLabel(gramsValue),
      averagePrice,
      invested: investedAmount,
      currentValue: investedAmount,
      pnl: 0,
      verified,
      verificationLabel: verificationLabel(verified),
    },
  };
}

async function getPortfolio({ userId, query = {} }) {
  const investor = await db('investors')
    .where({ user_id: userId })
    .whereNull('deleted_at')
    .first();

  if (!investor) {
    throw new AppError('Investor profile not found', 404);
  }

  const filter = normalizePortfolioType(query.type || query.filter || 'all');
  const [unlisted, gold] = await Promise.all([
    loadUnlistedSharesHolding(userId),
    loadDigitalGoldHolding(userId),
  ]);
  const cards = [
    unlisted.card,
    gold.card,
    unavailableCard({
      key: 'digital_silver',
      title: 'Digital Silver',
      quantityLabel: 'Total Weight',
    }),
    unavailableCard({
      key: 'fds',
      title: "FD's",
      quantityLabel: "No of FD's",
    }),
  ];

  const items = filter === 'all' ? cards : cards.filter((card) => card.key === filter);

  const summary = items.reduce(
    (totals, card) => {
      if (!card.available) return totals;
      totals.invested = money(totals.invested + Number(card.invested || 0));
      totals.currentPrice = money(totals.currentPrice + Number(card.currentPrice || 0));
      totals.pnl = money(totals.pnl + Number(card.pnl || 0));
      return totals;
    },
    { invested: 0, currentPrice: 0, pnl: 0 }
  );

  return {
    tab: 'holdings',
    summary,
    items,
  };
}

async function getPortfolioDetail({ userId, query = {}, req = null }) {
  const investor = await db('investors')
    .where({ user_id: userId })
    .whereNull('deleted_at')
    .first();

  if (!investor) {
    throw new AppError('Investor profile not found', 404);
  }

  const type = normalizePortfolioType(query.type || query.filter || 'all');
  const [unlisted, gold] = await Promise.all([
    loadUnlistedSharePositions(userId, req),
    loadDigitalGoldHolding(userId),
  ]);

  if (type === 'digital_silver' || type === 'fds') {
    return {
      type,
      title: TYPE_TITLES[type],
      available: false,
      message: 'Data not available',
      summary: { invested: null, currentPrice: null, pnl: null },
      holdings: [],
    };
  }

  let holdings = [];
  if (type === 'unlisted_shares') {
    holdings = unlisted;
  } else if (type === 'digital_gold') {
    holdings = [gold.position];
  } else {
    holdings = [...unlisted];
    if (gold.position.quantity > 0 || gold.position.invested > 0) {
      holdings.push(gold.position);
    }
  }

  return {
    type,
    title: TYPE_TITLES[type],
    available: true,
    message: null,
    summary: summarizeHoldings(holdings),
    holdings,
  };
}

module.exports = {
  getPortfolio,
  getPortfolioDetail,
};
