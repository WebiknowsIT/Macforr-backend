const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');

const GOLD_HELD_STATUSES = ['confirmed', 'success', 'completed'];
const SHARE_HELD_STATUSES = ['success'];

function money(value) {
  return Number(Number(value || 0).toFixed(2));
}

function gramsLabel(value) {
  const grams = Number(value || 0);
  if (!Number.isFinite(grams)) return '0gm';
  const text = grams.toFixed(4).replace(/\.?0+$/, '');
  return `${text || '0'}gm`;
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

async function loadUnlistedSharesHolding(userId) {
  const rows = await db('transactions as t')
    .leftJoin('unlisted_shares as s', 's.id', 't.unlisted_share_id')
    .where('t.user_id', userId)
    .whereNull('t.deleted_at')
    .where('t.type', 'buy')
    .whereIn('t.status', SHARE_HELD_STATUSES)
    .select('t.quantity', 't.amount', 's.price');

  let quantity = 0;
  let invested = 0;
  let currentPrice = 0;

  for (const row of rows) {
    const qty = Number(row.quantity || 0);
    const amount = Number(row.amount || 0);
    const rate = Number(row.price || 0);
    quantity += qty;
    invested += amount;
    currentPrice += qty * (rate > 0 ? rate : amount && qty ? amount / qty : 0);
  }

  const investedAmount = money(invested);
  const current = money(currentPrice || investedAmount);

  return {
    key: 'unlisted_shares',
    title: 'Unlisted Shares',
    available: true,
    quantityLabel: 'No of Shares Bought',
    quantity,
    invested: investedAmount,
    currentPrice: current,
    pnl: money(current - investedAmount),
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

  return {
    key: 'digital_gold',
    title: 'Digital Gold',
    available: true,
    quantityLabel: 'Total Weight',
    quantity: gramsLabel(grams),
    grams: Number(grams.toFixed(4)),
    invested: investedAmount,
    currentPrice: investedAmount,
    pnl: 0,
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

  const filter = String(query.type || query.filter || 'all').trim().toLowerCase();
  const cards = [
    await loadUnlistedSharesHolding(userId),
    await loadDigitalGoldHolding(userId),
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

  const items =
    !filter || filter === 'all' ? cards : cards.filter((card) => card.key === filter);

  if (filter && filter !== 'all' && !items.length) {
    throw new AppError('type must be all, unlisted_shares, digital_gold, digital_silver, or fds', 400);
  }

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

module.exports = {
  getPortfolio,
};
