const { db, SYSTEM_USER_ROLES } = require('./shared');

function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfDay(date) {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

function startOfMonth(date) {
  const d = new Date(date);
  return startOfDay(new Date(d.getFullYear(), d.getMonth(), 1));
}

function startOfQuarter(date) {
  const d = new Date(date);
  const quarterStartMonth = Math.floor(d.getMonth() / 3) * 3;
  return startOfDay(new Date(d.getFullYear(), quarterStartMonth, 1));
}

function startOfYear(date) {
  const d = new Date(date);
  return startOfDay(new Date(d.getFullYear(), 0, 1));
}

function parseDateInput(value) {
  if (!value) return null;
  const d = new Date(String(value));
  return Number.isNaN(d.getTime()) ? null : d;
}

function toDateOnly(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function toDbStart(date) {
  return `${toDateOnly(date)} 00:00:00`;
}

function toDbEnd(date) {
  return `${toDateOnly(date)} 23:59:59.999`;
}

function resolveDateRange(query = {}) {
  const period = String(query.period || 'monthly').trim().toLowerCase();
  const now = new Date();
  let from;
  let to = endOfDay(now);
  let label = 'This month';

  switch (period) {
    case '7d':
    case 'weekly':
      from = startOfDay(new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000));
      label = 'Last 7 days';
      break;
    case '30d':
      from = startOfDay(new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000));
      label = 'Last 30 days';
      break;
    case 'quarterly':
    case 'quarter': {
      const year = Number(query.year) || now.getFullYear();
      const quarter = Math.min(Math.max(Number(query.quarter) || Math.floor(now.getMonth() / 3) + 1, 1), 4);
      from = startOfDay(new Date(year, (quarter - 1) * 3, 1));
      to = endOfDay(new Date(year, quarter * 3, 0));
      label = `Q${quarter} ${year}`;
      break;
    }
    case 'yearly':
    case 'year': {
      const year = Number(query.year) || now.getFullYear();
      from = startOfDay(new Date(year, 0, 1));
      to = endOfDay(new Date(year, 11, 31));
      label = `Year ${year}`;
      break;
    }
    case 'custom':
    case 'range': {
      const customFrom = parseDateInput(query.dateFrom || query.from);
      const customTo = parseDateInput(query.dateTo || query.to);
      from = customFrom ? startOfDay(customFrom) : startOfMonth(now);
      to = customTo ? endOfDay(customTo) : endOfDay(now);
      if (from > to) {
        const swap = from;
        from = startOfDay(to);
        to = endOfDay(swap);
      }
      label = 'Custom range';
      break;
    }
    case 'monthly':
    case 'month':
    default:
      from = startOfMonth(now);
      label = 'This month';
      break;
  }

  const spanDays = Math.max(1, Math.ceil((to - from) / (24 * 60 * 60 * 1000)));
  let bucket = 'day';
  if (spanDays > 120) bucket = 'month';
  else if (spanDays > 45) bucket = 'week';

  return {
    period: ['7d', 'weekly', '30d', 'monthly', 'month', 'quarterly', 'quarter', 'yearly', 'year', 'custom', 'range'].includes(period)
      ? period === 'week'
        ? '7d'
        : period === 'month'
          ? 'monthly'
          : period === 'quarter'
            ? 'quarterly'
            : period === 'year'
              ? 'yearly'
              : period === 'range'
                ? 'custom'
                : period === 'weekly'
                  ? '7d'
                  : period
      : 'monthly',
    from,
    to,
    label,
    bucket,
  };
}

function formatBucketLabel(value, bucket) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  if (bucket === 'month') {
    return date.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
  }
  if (bucket === 'week') {
    return `W/c ${date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}`;
  }
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

function countOf(row) {
  return Number(row?.count || 0);
}

async function safeCount(queryBuilder) {
  try {
    const row = await queryBuilder.first();
    return countOf(row);
  } catch {
    return 0;
  }
}

async function getSeries({ table, dateColumn, from, to, bucket, extra = (qb) => qb }) {
  try {
    let query = db(table)
      .whereBetween(dateColumn, [toDbStart(from), toDbEnd(to)])
      .select(db.raw(`date_trunc(?, ??) as bucket`, [bucket, dateColumn]))
      .count('* as count')
      .groupBy('bucket')
      .orderBy('bucket', 'asc');

    query = extra(query);

    const rows = await query;
    return rows.map((row) => ({
      bucket: row.bucket,
      label: formatBucketLabel(row.bucket, bucket),
      count: countOf(row),
    }));
  } catch {
    return [];
  }
}

async function getTransactionSeries({ from, to, bucket }) {
  try {
    const rows = await db('transactions')
      .whereNull('deleted_at')
      .whereBetween('created_at', [toDbStart(from), toDbEnd(to)])
      .select(db.raw(`date_trunc(?, created_at) as bucket`, [bucket]))
      .count('* as count')
      .sum({ amount: 'amount' })
      .groupBy('bucket')
      .orderBy('bucket', 'asc');

    return rows.map((row) => ({
      bucket: row.bucket,
      label: formatBucketLabel(row.bucket, bucket),
      count: countOf(row),
      amount: Number(row.amount || 0),
    }));
  } catch {
    return [];
  }
}

async function getLoanStatusDistribution({ from, to }) {
  try {
    const rows = await db('loan_applications')
      .whereNull('deleted_at')
      .whereBetween('created_at', [toDbStart(from), toDbEnd(to)])
      .groupBy('status')
      .select('status')
      .count('* as count');

    return rows.map((row) => ({
      name: row.status || 'unknown',
      value: countOf(row),
    }));
  } catch {
    return [];
  }
}

async function getCardStatusDistribution({ from, to }) {
  try {
    const rows = await db('corporate_card_applications')
      .whereNull('deleted_at')
      .whereBetween('created_at', [toDbStart(from), toDbEnd(to)])
      .groupBy('status')
      .select('status')
      .count('* as count');

    return rows.map((row) => ({
      name: row.status || 'unknown',
      value: countOf(row),
    }));
  } catch {
    return [];
  }
}

async function getRecentActivity({ from, to }) {
  try {
    const rows = await db('audit_logs')
      .whereBetween('created_at', [toDbStart(from), toDbEnd(to)])
      .select('id', 'module', 'action', 'status', 'user_role', 'reference_type', 'created_at', 'meta')
      .orderBy('created_at', 'desc')
      .limit(10);

    return rows.map((row) => ({
      id: row.id,
      module: row.module,
      action: row.action,
      status: row.status,
      userRole: row.user_role,
      referenceType: row.reference_type,
      createdAt: row.created_at,
      meta: row.meta,
    }));
  } catch {
    return [];
  }
}

async function getDashboard(query = {}) {
  const range = resolveDateRange(query);
  const { from, to, bucket, period, label } = range;
  const fromIso = toDbStart(from);
  const toIso = toDbEnd(to);

  const [
    totalUsers,
    systemUsers,
    investors,
    corporates,
    activeUsers,
    newUsersInPeriod,
    newInvestorsInPeriod,
    newCorporatesInPeriod,
    kycPendingInvestors,
    kycPendingCorporates,
    loanApplicationsInPeriod,
    transactionsInPeriod,
    transactionVolumeInPeriod,
    cardApplicationsInPeriod,
    cardsAssignedInPeriod,
    investorGrowth,
    corporateGrowth,
    transactionSeries,
    loanStatusDistribution,
    cardStatusDistribution,
    recentUsers,
    recentActivity,
  ] = await Promise.all([
    safeCount(db('users').whereNull('deleted_at').count('* as count')),
    safeCount(
      db('users').whereIn('role', SYSTEM_USER_ROLES).whereNull('deleted_at').count('* as count')
    ),
    safeCount(db('investors').whereNull('deleted_at').count('* as count')),
    safeCount(db('corporates').whereNull('deleted_at').count('* as count')),
    safeCount(db('users').where({ status: 'active' }).whereNull('deleted_at').count('* as count')),
    safeCount(
      db('users')
        .whereNull('deleted_at')
        .whereBetween('created_at', [fromIso, toIso])
        .count('* as count')
    ),
    safeCount(
      db('investors')
        .whereNull('deleted_at')
        .whereBetween('created_at', [fromIso, toIso])
        .count('* as count')
    ),
    safeCount(
      db('corporates')
        .whereNull('deleted_at')
        .whereBetween('created_at', [fromIso, toIso])
        .count('* as count')
    ),
    safeCount(
      db('investors')
        .whereNull('deleted_at')
        .whereIn('kyc_status', ['pending', 'submitted', 'under_review'])
        .count('* as count')
    ),
    safeCount(
      db('corporates')
        .whereNull('deleted_at')
        .whereIn('kyc_status', ['pending', 'submitted', 'under_review'])
        .count('* as count')
    ),
    safeCount(
      db('loan_applications')
        .whereNull('deleted_at')
        .whereBetween('created_at', [fromIso, toIso])
        .count('* as count')
    ),
    safeCount(
      db('transactions')
        .whereNull('deleted_at')
        .whereBetween('created_at', [fromIso, toIso])
        .count('* as count')
    ),
    (async () => {
      try {
        const row = await db('transactions')
          .whereNull('deleted_at')
          .whereBetween('created_at', [fromIso, toIso])
          .sum({ amount: 'amount' })
          .first();
        return Number(row?.amount || 0);
      } catch {
        return 0;
      }
    })(),
    safeCount(
      db('corporate_card_applications')
        .whereNull('deleted_at')
        .whereBetween('created_at', [fromIso, toIso])
        .count('* as count')
    ),
    safeCount(
      db('corporate_card_applications')
        .whereNull('deleted_at')
        .where({ status: 'assigned' })
        .whereBetween('created_at', [fromIso, toIso])
        .count('* as count')
    ),
    getSeries({
      table: 'investors',
      dateColumn: 'created_at',
      from,
      to,
      bucket,
      extra: (qb) => qb.whereNull('deleted_at'),
    }),
    getSeries({
      table: 'corporates',
      dateColumn: 'created_at',
      from,
      to,
      bucket,
      extra: (qb) => qb.whereNull('deleted_at'),
    }),
    getTransactionSeries({ from, to, bucket }),
    getLoanStatusDistribution({ from, to }),
    getCardStatusDistribution({ from, to }),
    db('users')
      .select('id', 'name', 'email', 'phone', 'role', 'status', 'created_at')
      .whereNull('deleted_at')
      .whereBetween('created_at', [fromIso, toIso])
      .orderBy('created_at', 'desc')
      .limit(8)
      .catch(() => []),
    getRecentActivity({ from, to }),
  ]);

  const growthMap = new Map();
  for (const row of investorGrowth) {
    const key = String(row.bucket);
    growthMap.set(key, {
      label: row.label,
      investors: row.count,
      corporates: 0,
      users: row.count,
    });
  }
  for (const row of corporateGrowth) {
    const key = String(row.bucket);
    const existing = growthMap.get(key) || {
      label: row.label,
      investors: 0,
      corporates: 0,
      users: 0,
    };
    existing.corporates = row.count;
    existing.users = existing.investors + existing.corporates;
    growthMap.set(key, existing);
  }

  const userGrowth = Array.from(growthMap.entries())
    .sort((a, b) => new Date(a[0]) - new Date(b[0]))
    .map(([, value]) => value);

  return {
    filters: {
      period,
      label,
      dateFrom: toDateOnly(from),
      dateTo: toDateOnly(to),
      bucket,
    },
    counts: {
      totalUsers,
      systemUsers,
      investors,
      corporates,
      activeUsers,
      kycPending: kycPendingInvestors + kycPendingCorporates,
    },
    periodStats: {
      newUsers: newUsersInPeriod,
      newInvestors: newInvestorsInPeriod,
      newCorporates: newCorporatesInPeriod,
      loanApplications: loanApplicationsInPeriod,
      transactions: transactionsInPeriod,
      transactionVolume: transactionVolumeInPeriod,
      cardApplications: cardApplicationsInPeriod,
      cardsAssigned: cardsAssignedInPeriod,
      kycPendingInvestors,
      kycPendingCorporates,
    },
    charts: {
      userGrowth,
      transactions: transactionSeries,
      loanStatusDistribution,
      cardStatusDistribution,
    },
    recentUsers,
    recentActivity,
  };
}

module.exports = {
  getDashboard,
  resolveDateRange,
};
