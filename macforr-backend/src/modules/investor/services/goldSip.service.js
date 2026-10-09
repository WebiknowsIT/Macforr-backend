const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');
const goldService = require('./gold.service');
const safegold = require('../../../shared/integrations/safegold/safegold.client');

const MIN_SIP_AMOUNT = 10;
const FREQUENCIES = ['daily', 'weekly', 'monthly'];
const WEEKDAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const WEEKDAY_INDEX = {
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
  sun: 0,
};

function toNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function startOfDay(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function normalizeWeekdays(value) {
  const list = Array.isArray(value) ? value : value != null ? [value] : [];
  const normalized = [
    ...new Set(
      list
        .map((item) => String(item || '').trim().toLowerCase().slice(0, 3))
        .map((item) => {
          if (WEEKDAY_KEYS.includes(item)) return item;
          const full = String(item).toLowerCase();
          const match = WEEKDAY_KEYS.find((key) => full.startsWith(key));
          return match || null;
        })
        .filter(Boolean)
    ),
  ];

  if (!normalized.length) {
    throw new AppError('paymentDays is required for weekly SIP (e.g. ["thu","fri"])', 400);
  }

  return normalized;
}

function computeNextRunAt({ frequency, paymentDays, dayOfMonth, fromDate = new Date() }) {
  const from = startOfDay(fromDate);

  if (frequency === 'daily') {
    return addDays(from, 1);
  }

  if (frequency === 'weekly') {
    const days = normalizeWeekdays(paymentDays)
      .map((key) => WEEKDAY_INDEX[key])
      .sort((a, b) => a - b);

    for (let offset = 1; offset <= 8; offset += 1) {
      const candidate = addDays(from, offset);
      if (days.includes(candidate.getDay())) {
        return candidate;
      }
    }
    return addDays(from, 7);
  }

  // monthly
  const day = Number(dayOfMonth);
  if (!Number.isInteger(day) || day < 1 || day > 28) {
    throw new AppError('dayOfMonth must be between 1 and 28 for monthly SIP', 400);
  }

  const year = from.getFullYear();
  const month = from.getMonth();
  let candidate = new Date(year, month, day);
  candidate.setHours(0, 0, 0, 0);
  if (candidate <= from) {
    candidate = new Date(year, month + 1, day);
    candidate.setHours(0, 0, 0, 0);
  }
  return candidate;
}

function parseSipPayload(payload = {}) {
  const metal = String(payload.metal || 'gold').trim().toLowerCase();
  if (metal !== 'gold') {
    throw new AppError('Only metal=gold is supported currently', 400);
  }

  const frequency = String(payload.frequency || '').trim().toLowerCase();
  if (!FREQUENCIES.includes(frequency)) {
    throw new AppError('frequency must be daily, weekly, or monthly', 400);
  }

  const amountInr = toNumber(payload.amountInr ?? payload.amount_inr ?? payload.amount);
  if (!amountInr || amountInr < MIN_SIP_AMOUNT) {
    throw new AppError(`amountInr must be at least ₹${MIN_SIP_AMOUNT}`, 400);
  }

  let paymentDays = null;
  let dayOfMonth = null;

  if (frequency === 'weekly') {
    paymentDays = normalizeWeekdays(payload.paymentDays ?? payload.payment_days);
  }

  if (frequency === 'monthly') {
    dayOfMonth = Number(payload.dayOfMonth ?? payload.day_of_month);
    if (!Number.isInteger(dayOfMonth) || dayOfMonth < 1 || dayOfMonth > 28) {
      throw new AppError('dayOfMonth must be between 1 and 28 for monthly SIP', 400);
    }
  }

  return {
    metal,
    frequency,
    amountInr: Math.round(amountInr * 100) / 100,
    paymentDays,
    dayOfMonth,
  };
}

function mapSipRow(row) {
  let paymentDays = row.payment_days || null;
  if (typeof paymentDays === 'string') {
    try {
      paymentDays = JSON.parse(paymentDays);
    } catch {
      paymentDays = null;
    }
  }

  return {
    id: String(row.id),
    metal: row.metal,
    frequency: row.frequency,
    amountInr: Number(row.amount_inr),
    paymentDays,
    dayOfMonth: row.day_of_month != null ? Number(row.day_of_month) : null,
    status: row.status,
    startsAt: row.starts_at,
    nextRunAt: row.next_run_at,
    pausedAt: row.paused_at,
    cancelledAt: row.cancelled_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapInstallmentRow(row) {
  return {
    id: String(row.id),
    sipId: String(row.sip_id),
    amountInr: Number(row.amount_inr),
    goldAmount: row.gold_amount != null ? Number(row.gold_amount) : null,
    buyPrice: row.buy_price != null ? Number(row.buy_price) : null,
    rateId: row.rate_id,
    safegoldTxId: row.safegold_tx_id != null ? Number(row.safegold_tx_id) : null,
    paymentRef: row.payment_ref,
    status: row.status,
    failureReason: row.failure_reason,
    dueAt: row.due_at,
    completedAt: row.completed_at,
    createdAt: row.created_at,
  };
}

async function requireMappedSafeGoldUser(userId) {
  const mapped = await db('investor_safegold_users')
    .where({ user_id: userId })
    .whereNull('deleted_at')
    .first();

  if (!mapped) {
    throw new AppError('SafeGold wallet not registered. Call POST /gold/register first.', 404);
  }

  return mapped;
}

async function getSipOrThrow({ userId, sipId }) {
  const id = toNumber(sipId);
  if (!id) throw new AppError('Valid sip id is required', 400);

  const row = await db('investor_gold_sips')
    .where({ id, user_id: userId })
    .whereNull('deleted_at')
    .first();

  if (!row) {
    throw new AppError('SIP not found', 404);
  }

  return row;
}

/**
 * Landing helpers for Digital Gold screen.
 */
async function getOverview() {
  const buyPrice = await goldService.getBuyPrice();
  const current = Number(buyPrice.current_price || 0);
  const history = buildPriceHistorySeries({ range: '1Y', currentPrice: current });

  return {
    metal: 'gold',
    title: '24k Digital Gold',
    purity: '999.9+',
    minInvestInr: MIN_SIP_AMOUNT,
    buyPrice: {
      currentPrice: current,
      applicableTax: Number(buyPrice.applicable_tax || 3),
      rateId: buyPrice.rate_id,
      rateValidity: buyPrice.rate_validity || null,
      live: true,
    },
    recommendedBuyAmounts: [100, 500, 1000, 2000, 5000, 10000],
    recommendedSipAmounts: [50, 100, 200, 500, 1000],
    sipFrequencies: FREQUENCIES,
    returns: {
      range: '1Y',
      percent: history.returnPercent,
    },
    comparison: {
      minimumPurchase: { digital: `₹${MIN_SIP_AMOUNT}`, physical: 'Higher' },
      buySell247: { digital: true, physical: false },
      noMakingCharges: { digital: true, physical: false },
      purity: { digital: '24K, 999.9+', physical: 'Varies' },
      redeemPhysical: { digital: true, physical: true },
    },
  };
}

function buildPriceHistorySeries({ range = '1Y', currentPrice }) {
  const ranges = {
    '1M': 30,
    '3M': 90,
    '1Y': 365,
    '3Y': 365 * 3,
    '5Y': 365 * 5,
  };
  const days = ranges[String(range).toUpperCase()] || ranges['1Y'];
  const end = Number(currentPrice) || 3170.34;
  // Synthetic history for chart until SafeGold historical API is available.
  const start = end / (1 + (days >= 365 ? 0.2387 : days >= 90 ? 0.08 : 0.03));
  const points = [];
  const steps = Math.min(days, 60);
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const noise = Math.sin(i * 0.7) * end * 0.008;
    const price = start + (end - start) * t + noise;
    const at = addDays(startOfDay(new Date()), -Math.round(days * (1 - t)));
    points.push({
      date: at.toISOString().slice(0, 10),
      price: Math.round(price * 100) / 100,
    });
  }

  const returnPercent =
    start > 0 ? Math.round(((end - start) / start) * 10000) / 100 : 0;

  return {
    range: String(range).toUpperCase(),
    returnPercent,
    points,
    note: 'Synthetic series derived from current live price until SafeGold history API is wired.',
  };
}

async function getPriceHistory({ range = '1Y' }) {
  const buyPrice = await goldService.getBuyPrice();
  return buildPriceHistorySeries({
    range,
    currentPrice: buyPrice.current_price,
  });
}

async function createSip({ userId, payload = {} }) {
  const mapped = await requireMappedSafeGoldUser(userId);
  const parsed = parseSipPayload(payload);
  const now = new Date();
  const nextRunAt = computeNextRunAt({
    frequency: parsed.frequency,
    paymentDays: parsed.paymentDays,
    dayOfMonth: parsed.dayOfMonth,
    fromDate: now,
  });

  const [row] = await db('investor_gold_sips')
    .insert({
      user_id: userId,
      safegold_user_id: mapped.safegold_user_id,
      metal: parsed.metal,
      frequency: parsed.frequency,
      amount_inr: parsed.amountInr,
      payment_days: parsed.paymentDays ? JSON.stringify(parsed.paymentDays) : null,
      day_of_month: parsed.dayOfMonth,
      status: 'active',
      starts_at: now,
      next_run_at: nextRunAt,
    })
    .returning('*');

  const sip = mapSipRow(row);
  const runFirst =
    payload.runFirstInstallment === true ||
    payload.run_first_installment === true ||
    String(payload.runFirstInstallment || '').toLowerCase() === 'true';

  let firstInstallment = null;
  if (runFirst) {
    firstInstallment = await runInstallment({
      userId,
      sipId: row.id,
      payload: {
        paymentRef: payload.paymentRef || payload.payment_ref || `sip-first-${row.id}-${Date.now()}`,
        pincode: payload.pincode || payload.pinCode || mapped.pin_code,
      },
    });
  }

  return {
    sip,
    firstInstallment,
    message: firstInstallment
      ? firstInstallment.status === 'success'
        ? 'SIP created and first installment successful'
        : 'SIP created but first installment failed'
      : 'SIP created successfully',
  };
}

async function listSips({ userId, query = {} }) {
  let q = db('investor_gold_sips').where({ user_id: userId }).whereNull('deleted_at');

  if (query.status) {
    q = q.andWhere('status', String(query.status).trim().toLowerCase());
  }

  const rows = await q.orderBy('id', 'desc');
  return { items: rows.map(mapSipRow) };
}

async function getSip({ userId, sipId }) {
  const row = await getSipOrThrow({ userId, sipId });
  const installments = await db('investor_gold_sip_installments')
    .where({ sip_id: row.id, user_id: userId })
    .whereNull('deleted_at')
    .orderBy('id', 'desc')
    .limit(20);

  return {
    sip: mapSipRow(row),
    recentInstallments: installments.map(mapInstallmentRow),
  };
}

async function pauseSip({ userId, sipId }) {
  const row = await getSipOrThrow({ userId, sipId });
  if (row.status !== 'active') {
    throw new AppError('Only an active SIP can be paused', 400);
  }

  await db('investor_gold_sips')
    .where({ id: row.id })
    .update({
      status: 'paused',
      paused_at: db.fn.now(),
      updated_at: db.fn.now(),
    });

  return getSip({ userId, sipId: row.id });
}

async function resumeSip({ userId, sipId }) {
  const row = await getSipOrThrow({ userId, sipId });
  if (row.status !== 'paused') {
    throw new AppError('Only a paused SIP can be resumed', 400);
  }

  const nextRunAt = computeNextRunAt({
    frequency: row.frequency,
    paymentDays: row.payment_days,
    dayOfMonth: row.day_of_month,
    fromDate: new Date(),
  });

  await db('investor_gold_sips')
    .where({ id: row.id })
    .update({
      status: 'active',
      paused_at: null,
      next_run_at: nextRunAt,
      updated_at: db.fn.now(),
    });

  return getSip({ userId, sipId: row.id });
}

async function cancelSip({ userId, sipId }) {
  const row = await getSipOrThrow({ userId, sipId });
  if (row.status === 'cancelled') {
    return getSip({ userId, sipId: row.id });
  }

  await db('investor_gold_sips')
    .where({ id: row.id })
    .update({
      status: 'cancelled',
      cancelled_at: db.fn.now(),
      next_run_at: null,
      updated_at: db.fn.now(),
    });

  return getSip({ userId, sipId: row.id });
}

async function listInstallments({ userId, sipId }) {
  const row = await getSipOrThrow({ userId, sipId });
  const items = await db('investor_gold_sip_installments')
    .where({ sip_id: row.id, user_id: userId })
    .whereNull('deleted_at')
    .orderBy('id', 'desc');

  return {
    sipId: String(row.id),
    items: items.map(mapInstallmentRow),
  };
}

/**
 * Run one SIP installment:
 * payment success (caller/PG) → buy verify → buy confirm → status → wallet.
 */
async function runInstallment({ userId, sipId, payload = {} }) {
  const sip = await getSipOrThrow({ userId, sipId });
  if (sip.status !== 'active') {
    throw new AppError('SIP is not active', 400);
  }

  const mapped = await requireMappedSafeGoldUser(userId);
  const paymentRef =
    String(payload.paymentRef || payload.payment_ref || '').trim() ||
    `sip-${sip.id}-${Date.now()}`;

  const [installment] = await db('investor_gold_sip_installments')
    .insert({
      sip_id: sip.id,
      user_id: userId,
      amount_inr: sip.amount_inr,
      payment_ref: paymentRef,
      status: 'payment_success',
      due_at: sip.next_run_at || new Date(),
    })
    .returning('*');

  try {
    const buy = await goldService.buyVerify({
      userId,
      payload: {
        amountInr: Number(sip.amount_inr),
      },
    });

    await db('investor_gold_sip_installments')
      .where({ id: installment.id })
      .update({
        status: 'buy_verified',
        gold_amount: buy.quote?.goldAmount ?? null,
        buy_price: buy.quote?.buyPrice ?? null,
        rate_id: buy.quote?.rateId != null ? String(buy.quote.rateId) : null,
        safegold_tx_id: buy.txId,
        gold_transaction_id: buy.localTxId,
        buy_verify_response: buy.safegold,
        updated_at: db.fn.now(),
      });

    const pinCode = String(
      payload.pincode || payload.pinCode || payload.pin_code || mapped.pin_code || ''
    ).trim();

    const confirm = await goldService.confirmVerifiedBuy({
      userId,
      payload: {
        txId: buy.txId,
        pincode: pinCode,
      },
    });

    let statusPayload = null;
    try {
      statusPayload = await goldService.buyStatus({ userId, txId: buy.txId });
    } catch {
      statusPayload = null;
    }

    const statusValue = String(
      statusPayload?.safegold?.status ??
        statusPayload?.safegold?.order_status ??
        confirm?.safegold?.status ??
        '1'
    );
    const success =
      statusValue === '1' ||
      statusValue === 'success' ||
      statusValue.toLowerCase() === 'success' ||
      confirm?.safegold != null;

    const nextRunAt = computeNextRunAt({
      frequency: sip.frequency,
      paymentDays: sip.payment_days,
      dayOfMonth: sip.day_of_month,
      fromDate: new Date(),
    });

    await db('investor_gold_sips')
      .where({ id: sip.id })
      .update({
        next_run_at: nextRunAt,
        updated_at: db.fn.now(),
      });

    await db('investor_gold_sip_installments')
      .where({ id: installment.id })
      .update({
        status: success ? 'success' : 'failed',
        buy_confirm_response: confirm.safegold,
        buy_status_response: statusPayload?.safegold || null,
        failure_reason: success ? null : 'Buy confirmation unsuccessful',
        completed_at: success ? db.fn.now() : null,
        updated_at: db.fn.now(),
      });

    const wallet = await safegold.getUser(mapped.safegold_user_id);
    const updated = await db('investor_gold_sip_installments')
      .where({ id: installment.id })
      .first();

    return {
      ...mapInstallmentRow(updated),
      wallet,
      nextRunAt,
      transactionSuccessful: success,
    };
  } catch (error) {
    await db('investor_gold_sip_installments')
      .where({ id: installment.id })
      .update({
        status: 'failed',
        failure_reason: error.message || 'Installment failed',
        updated_at: db.fn.now(),
      });

    const updated = await db('investor_gold_sip_installments')
      .where({ id: installment.id })
      .first();

    return {
      ...mapInstallmentRow(updated),
      transactionSuccessful: false,
      refundSuggested: true,
    };
  }
}

module.exports = {
  MIN_SIP_AMOUNT,
  getOverview,
  getPriceHistory,
  createSip,
  listSips,
  getSip,
  pauseSip,
  resumeSip,
  cancelSip,
  listInstallments,
  runInstallment,
  computeNextRunAt,
};
