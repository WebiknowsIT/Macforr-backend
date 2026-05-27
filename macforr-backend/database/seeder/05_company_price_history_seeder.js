function daysAgo(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() - days);
  return d;
}

function toIsoDate(date) {
  return date.toISOString().slice(0, 10);
}

function buildOffsetsInDays() {
  const offsets = [];
  const seen = new Set();

  function addOffset(day) {
    if (day < 0 || seen.has(day)) return;
    seen.add(day);
    offsets.push(day);
  }

  // 1M: daily
  for (let day = 0; day <= 45; day += 1) addOffset(day);
  // 3M-6M: every 3 days
  for (let day = 48; day <= 180; day += 3) addOffset(day);
  // 6M-1Y: weekly
  for (let day = 187; day <= 365; day += 7) addOffset(day);
  // 1Y-3Y: bi-weekly
  for (let day = 379; day <= 1095; day += 14) addOffset(day);
  // 3Y-5Y: monthly approx
  for (let day = 1125; day <= 1825; day += 30) addOffset(day);

  return offsets.sort((a, b) => b - a);
}

function generateHistorySeries(basePrice) {
  const now = new Date();
  const offsets = buildOffsetsInDays();
  const points = [];
  let prev = Number(basePrice);

  for (let i = 0; i < offsets.length; i += 1) {
    const dt = daysAgo(now, offsets[i]);
    const progress = i + 1;
    const oscillation = Math.sin(progress / 3.1) * 0.016;
    const trend = progress * 0.004;
    const factor = 1 + oscillation + trend / offsets.length;
    const price = Number((basePrice * factor).toFixed(2));
    const changeAmount = Number((price - prev).toFixed(2));
    const changePercent = prev ? Number(((changeAmount / prev) * 100).toFixed(2)) : 0;

    points.push({
      recorded_on: toIsoDate(dt),
      price,
      change_amount: Number.isFinite(changeAmount) ? changeAmount : 0,
      change_percent: Number.isFinite(changePercent) ? changePercent : 0,
    });

    prev = price;
  }

  return points;
}

exports.seed = async function (knex) {
  const admin = await knex('users')
    .whereIn('role', ['superadmin', 'admin'])
    .whereNull('deleted_at')
    .orderBy('id', 'asc')
    .first();

  const actorId = admin?.id ?? null;
  const unlistedShares = await knex('unlisted_shares')
    .whereNull('deleted_at')
    .where('status', 'active')
    .whereNotNull('unlisted_company_id')
    .select('id', 'unlisted_company_id', 'price');

  for (const share of unlistedShares) {
    const history = generateHistorySeries(Number(share.price || 0));

    await knex('unlisted_company_price_history')
      .where({ unlisted_company_id: share.unlisted_company_id, unlisted_share_id: share.id })
      .del();

    if (!history.length) {
      continue;
    }

    await knex('unlisted_company_price_history').insert(
      history.map((point) => ({
        unlisted_company_id: share.unlisted_company_id,
        unlisted_share_id: share.id,
        recorded_on: point.recorded_on,
        price: point.price,
        change_amount: point.change_amount,
        change_percent: point.change_percent,
        created_by: actorId,
        updated_by: actorId,
      }))
    );
  }
};
