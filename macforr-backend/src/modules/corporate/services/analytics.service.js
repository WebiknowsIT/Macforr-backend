const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_EVENTS_PER_REQUEST = 50;

/** Event types the app may report, with the repeat window that counts as one event. */
const APP_EVENTS = {
  page_view: { dedupeMinutes: 30 },
  profile_click: { dedupeMinutes: 1 },
  contact_click: { dedupeMinutes: 1 },
  direction_tap: { dedupeMinutes: 1 },
  website_click: { dedupeMinutes: 1 },
  reel_view: { dedupeMinutes: 30 },
  enquiry: { dedupeMinutes: 24 * 60 },
};

const SOURCES = new Set([
  'discover',
  'reel',
  'search',
  'community',
  'saved',
  'notification',
  'chat',
  'profile',
  'direct',
]);

const RANGES = { '7d': 7, '30d': 30, '90d': 90 };

const TOP_ACTIONS = [
  { key: 'contact_clicks', label: 'Contact clicks', type: 'contact_click' },
  { key: 'profile_visits_from_story', label: 'Visit profile from Story', type: 'profile_click', source: 'reel' },
  { key: 'direction_taps', label: 'Direction taps', type: 'direction_tap' },
  { key: 'website_clicks', label: 'Website clicks', type: 'website_click' },
];

async function loadCorporateByUserId(userId) {
  const corporate = await db('corporates')
    .where({ user_id: userId })
    .whereNull('deleted_at')
    .first('id', 'company_name');
  if (!corporate) {
    throw new AppError('Corporate profile not found', 404);
  }
  return corporate;
}

function parseRange(value) {
  const key = String(value || '30d').trim().toLowerCase();
  const days = RANGES[key];
  if (!days) {
    throw new AppError('range must be 7d, 30d, or 90d', 400);
  }
  const to = new Date();
  const from = new Date(to.getTime() - days * DAY_MS);
  const previousFrom = new Date(from.getTime() - days * DAY_MS);
  return { key, days, from, to, previousFrom, label: `${days}D` };
}

function compactNumber(value) {
  const n = Number(value || 0);
  const format = (num, suffix) => `${Number(num.toFixed(1)).toString()}${suffix}`;
  if (n >= 1e6) return format(n / 1e6, 'M');
  if (n >= 1e3) return format(n / 1e3, 'K');
  return String(n);
}

function metric(current, previous) {
  const value = Number(current || 0);
  const prev = Number(previous || 0);
  let changePercent = 0;
  if (prev > 0) changePercent = Math.round(((value - prev) / prev) * 100);
  else if (value > 0) changePercent = 100;

  return {
    value,
    display: compactNumber(value),
    previous: prev,
    changePercent,
    trend: changePercent > 0 ? 'up' : changePercent < 0 ? 'down' : 'flat',
  };
}

function cleanSource(value) {
  const source = String(value || '').trim().toLowerCase();
  if (!source) return null;
  return SOURCES.has(source) ? source : 'direct';
}

async function recordEvent({
  actorCorporateId = null,
  actorUserId = null,
  targetCorporateId,
  reelId = null,
  type,
  source = null,
  meta = null,
  dedupeMinutes = 0,
}) {
  if (!targetCorporateId || !type) return false;
  if (actorCorporateId && String(actorCorporateId) === String(targetCorporateId)) return false;

  if (dedupeMinutes > 0 && actorCorporateId) {
    const since = new Date(Date.now() - dedupeMinutes * 60 * 1000);
    const recent = await db('corporate_analytics_events')
      .where({
        actor_corporate_id: actorCorporateId,
        target_corporate_id: targetCorporateId,
        event_type: type,
      })
      .modify((query) => {
        if (reelId) query.andWhere({ reel_id: reelId });
        else query.whereNull('reel_id');
        if (source) query.andWhere({ source });
      })
      .where('created_at', '>=', since)
      .first('id');
    if (recent) return false;
  }

  await db('corporate_analytics_events').insert({
    target_corporate_id: targetCorporateId,
    reel_id: reelId,
    event_type: type,
    source,
    actor_corporate_id: actorCorporateId,
    actor_user_id: actorUserId,
    meta: meta || null,
  });
  return true;
}

/**
 * events: [{ event, businessId?, reelId?, source?, channel? }]
 * businessId is the company whose profile/ad was viewed or tapped; reelId alone is enough for ad events.
 */
async function recordEvents({ userId, events }) {
  const list = Array.isArray(events) ? events : events ? [events] : [];
  if (!list.length) {
    throw new AppError('events must be a non-empty array', 400);
  }
  if (list.length > MAX_EVENTS_PER_REQUEST) {
    throw new AppError(`Send up to ${MAX_EVENTS_PER_REQUEST} events at once`, 400);
  }

  const actor = await loadCorporateByUserId(userId);
  let recorded = 0;
  let skipped = 0;
  const errors = [];

  for (const [index, item] of list.entries()) {
    const type = String(item?.event || item?.type || '').trim().toLowerCase();
    const config = APP_EVENTS[type];
    if (!config) {
      errors.push({ index, message: `Unknown event: ${type || '(empty)'}` });
      continue;
    }

    const reelId = Number(item.reelId ?? item.reel_id) || null;
    let targetCorporateId = Number(item.businessId ?? item.business_id ?? item.corporateId) || null;

    if (reelId) {
      const reel = await db('reels').where({ id: reelId }).whereNull('deleted_at').first('corporate_id');
      if (!reel) {
        errors.push({ index, message: 'Reel not found' });
        continue;
      }
      targetCorporateId = Number(reel.corporate_id);
    }

    if (!targetCorporateId) {
      errors.push({ index, message: 'businessId or reelId is required' });
      continue;
    }

    const target = await db('corporates').where({ id: targetCorporateId }).whereNull('deleted_at').first('id');
    if (!target) {
      errors.push({ index, message: 'Business not found' });
      continue;
    }

    const channel = item.channel ? String(item.channel).trim().toLowerCase().slice(0, 20) : null;
    const saved = await recordEvent({
      actorCorporateId: actor.id,
      actorUserId: userId,
      targetCorporateId,
      reelId,
      type,
      source: cleanSource(item.source) || (reelId ? 'reel' : null),
      meta: channel ? { channel } : null,
      dedupeMinutes: config.dedupeMinutes,
    });
    if (saved) recorded += 1;
    else skipped += 1;
  }

  return { recorded, skipped, errors };
}

/** Fire-and-forget helper for server-side tracking; never throws. */
function track(args) {
  recordEvent(args).catch((error) => {
    console.error('Analytics event failed:', error.message);
  });
}

async function countEvents({ targetCorporateId, reelId, from, to, type, source }) {
  const query = db('corporate_analytics_events')
    .where({ event_type: type })
    .where('created_at', '>=', from)
    .where('created_at', '<', to);
  if (reelId) query.andWhere({ reel_id: reelId });
  else query.andWhere({ target_corporate_id: targetCorporateId });
  if (source) query.andWhere({ source });
  const row = await query.count('* as count').first();
  return Number(row?.count || 0);
}

async function countSaves({ corporateId, reelId, from, to }) {
  const query = db('corporate_saves').where('created_at', '>=', from).where('created_at', '<', to);
  if (reelId) {
    query.where({ type: 'media', reel_id: reelId });
  } else {
    query.where(function ownProfileOrAds() {
      this.where({ type: 'profile', saved_corporate_id: corporateId }).orWhere(function ownAds() {
        this.where('type', 'media').whereIn(
          'reel_id',
          db('reels').select('id').where({ corporate_id: corporateId })
        );
      });
    });
  }
  const row = await query.count('* as count').first();
  return Number(row?.count || 0);
}

async function periodPair(counter, range) {
  const [current, previous] = await Promise.all([
    counter(range.from, range.to),
    counter(range.previousFrom, range.from),
  ]);
  return metric(current, previous);
}

async function getPageAnalytics({ userId, range: rangeKey }) {
  const corporate = await loadCorporateByUserId(userId);
  const range = parseRange(rangeKey);
  const targetCorporateId = corporate.id;

  const eventMetric = (type, source) =>
    periodPair((from, to) => countEvents({ targetCorporateId, from, to, type, source }), range);

  const [pageViews, profileClicks, enquiries, saved, ...actions] = await Promise.all([
    eventMetric('page_view'),
    eventMetric('profile_click'),
    eventMetric('enquiry'),
    periodPair((from, to) => countSaves({ corporateId: targetCorporateId, from, to }), range),
    ...TOP_ACTIONS.map((action) => eventMetric(action.type, action.source)),
  ]);

  const topActions = TOP_ACTIONS.map((action, index) => ({
    key: action.key,
    label: action.label,
    value: actions[index].value,
    display: actions[index].value.toLocaleString('en-IN'),
    changePercent: actions[index].changePercent,
  })).sort((a, b) => b.value - a.value);

  return {
    company: {
      id: String(corporate.id),
      name: corporate.company_name,
      subtitle: 'Profile performance and organic discovery.',
    },
    range: {
      key: range.key,
      label: range.label,
      from: range.from.toISOString(),
      to: range.to.toISOString(),
    },
    metrics: { pageViews, profileClicks, enquiries, saved },
    topActions,
  };
}

async function getReelAnalytics({ userId, reelId, range: rangeKey }) {
  const corporate = await loadCorporateByUserId(userId);
  const id = Number(reelId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Valid reel id is required', 400);
  }

  const reel = await db('reels')
    .where({ id, corporate_id: corporate.id })
    .whereNull('deleted_at')
    .first('id', 'description', 'status', 'starts_on', 'ends_on', 'created_at');
  if (!reel) {
    throw new AppError('Reel campaign not found', 404);
  }

  const range = parseRange(rangeKey);
  const eventMetric = (type, source) =>
    periodPair((from, to) => countEvents({ reelId: id, from, to, type, source }), range);

  const [views, profileVisits, contactClicks, saves] = await Promise.all([
    eventMetric('reel_view'),
    eventMetric('profile_click'),
    eventMetric('contact_click'),
    periodPair((from, to) => countSaves({ reelId: id, from, to }), range),
  ]);

  const dailyRows = await db('corporate_analytics_events')
    .where({ reel_id: id })
    .whereIn('event_type', ['reel_view', 'profile_click', 'contact_click'])
    .where('created_at', '>=', range.from)
    .groupByRaw("DATE(created_at AT TIME ZONE 'Asia/Kolkata'), event_type")
    .select(
      db.raw("TO_CHAR(DATE(created_at AT TIME ZONE 'Asia/Kolkata'), 'YYYY-MM-DD') as day"),
      'event_type',
      db.raw('COUNT(*) as count')
    );

  const byDay = new Map();
  for (let i = range.days - 1; i >= 0; i -= 1) {
    const day = new Date(range.to.getTime() - i * DAY_MS + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
    byDay.set(day, { date: day, views: 0, profileVisits: 0, contactClicks: 0 });
  }
  for (const row of dailyRows) {
    const entry = byDay.get(row.day);
    if (!entry) continue;
    const count = Number(row.count || 0);
    if (row.event_type === 'reel_view') entry.views += count;
    if (row.event_type === 'profile_click') entry.profileVisits += count;
    if (row.event_type === 'contact_click') entry.contactClicks += count;
  }

  const clickThroughRate = views.value
    ? Math.round((profileVisits.value / views.value) * 1000) / 10
    : 0;

  return {
    reel: {
      id: String(reel.id),
      description: reel.description || null,
      status: reel.status,
      startsOn: reel.starts_on || null,
      endsOn: reel.ends_on || null,
    },
    range: {
      key: range.key,
      label: range.label,
      from: range.from.toISOString(),
      to: range.to.toISOString(),
    },
    metrics: { views, profileVisits, contactClicks, saves },
    clickThroughRate,
    daily: [...byDay.values()],
  };
}

function csvCell(value) {
  const text = String(value ?? '');
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

async function exportPageAnalyticsCsv({ userId, range }) {
  const data = await getPageAnalytics({ userId, range });
  const rows = [
    ['Company', data.company.name],
    ['Range', `${data.range.label} (${data.range.from.slice(0, 10)} to ${data.range.to.slice(0, 10)})`],
    [],
    ['Metric', 'Value', 'Previous period', 'Change %'],
    ['Page views', data.metrics.pageViews.value, data.metrics.pageViews.previous, data.metrics.pageViews.changePercent],
    ['Profile clicks', data.metrics.profileClicks.value, data.metrics.profileClicks.previous, data.metrics.profileClicks.changePercent],
    ['Enquiries', data.metrics.enquiries.value, data.metrics.enquiries.previous, data.metrics.enquiries.changePercent],
    ['Saved', data.metrics.saved.value, data.metrics.saved.previous, data.metrics.saved.changePercent],
    [],
    ['Top action', 'Value', 'Change %'],
    ...data.topActions.map((action) => [action.label, action.value, action.changePercent]),
  ];

  return {
    fileName: `page-analytics-${data.range.key}-${data.range.to.slice(0, 10)}.csv`,
    csv: `${rows.map((row) => row.map(csvCell).join(',')).join('\n')}\n`,
  };
}

module.exports = {
  APP_EVENTS,
  recordEvents,
  recordEvent,
  track,
  getPageAnalytics,
  getReelAnalytics,
  exportPageAnalyticsCsv,
};
