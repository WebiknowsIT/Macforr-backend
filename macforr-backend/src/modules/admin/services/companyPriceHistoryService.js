const { AppError, createAuditLog, db } = require('./shared');

function toIsoDate(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
}

async function listCompanyPriceHistory({ companyId, query }) {
  const company = await db('unlisted_companies')
    .where({ id: companyId })
    .whereNull('deleted_at')
    .first();
  if (!company) {
    throw new AppError('Company not found', 404);
  }

  const limit = Math.max(Number(query.limit || 120), 1);
  const from = query.from ? toIsoDate(query.from) : null;
  const to = query.to ? toIsoDate(query.to) : null;
  const unlistedShareId = query.unlistedShareId ? Number(query.unlistedShareId) : null;

  let q = db('unlisted_company_price_history')
    .where({ unlisted_company_id: companyId })
    .orderBy('recorded_on', 'desc')
    .limit(limit);

  if (from) {
    q = q.andWhere('recorded_on', '>=', from);
  }
  if (to) {
    q = q.andWhere('recorded_on', '<=', to);
  }
  if (unlistedShareId) {
    q = q.andWhere('unlisted_share_id', unlistedShareId);
  }

  const rows = await q;

  return {
    companyId,
    items: rows
      .slice()
      .reverse()
      .map((row) => ({
        id: row.id,
        companyId: row.unlisted_company_id,
        unlistedShareId: row.unlisted_share_id,
        recordedOn: row.recorded_on,
        price: Number(row.price),
        changeAmount:
          row.change_amount !== null ? Number(row.change_amount) : null,
        changePercent:
          row.change_percent !== null ? Number(row.change_percent) : null,
      })),
  };
}

async function upsertCompanyPriceHistory({
  companyId,
  payload,
  actor,
  context,
}) {
  const company = await db('unlisted_companies')
    .where({ id: companyId })
    .whereNull('deleted_at')
    .first();
  if (!company) {
    throw new AppError('Company not found', 404);
  }

  const points = Array.isArray(payload.points) ? payload.points : [];

  if (!points.length) {
    throw new AppError('points array is required', 400);
  }

  let upsertedCount = 0;

  await db.transaction(async (trx) => {
    for (const point of points) {
      const recordedOn = toIsoDate(point.recordedOn || point.recorded_on);
      const price = Number(point.price);
      const unlistedShareId = point.unlistedShareId ? Number(point.unlistedShareId) : null;

      if (!recordedOn || !Number.isFinite(price)) {
        throw new AppError('Each point requires valid recordedOn and price', 400);
      }

      const changeAmount =
        point.changeAmount !== undefined && point.changeAmount !== null
          ? Number(point.changeAmount)
          : null;
      const changePercent =
        point.changePercent !== undefined && point.changePercent !== null
          ? Number(point.changePercent)
          : null;

      const existing = await trx('unlisted_company_price_history')
        .where({
          unlisted_company_id: companyId,
          unlisted_share_id: unlistedShareId,
          recorded_on: recordedOn,
        })
        .first();

      if (existing) {
        await trx('unlisted_company_price_history')
          .where({ id: existing.id })
          .update({
            price,
            change_amount:
              changeAmount !== null && Number.isFinite(changeAmount)
                ? changeAmount
                : null,
            change_percent:
              changePercent !== null && Number.isFinite(changePercent)
                ? changePercent
                : null,
            updated_by: actor.id,
            updated_at: trx.fn.now(),
          });
      } else {
        await trx('unlisted_company_price_history').insert({
          unlisted_company_id: companyId,
          unlisted_share_id: unlistedShareId,
          recorded_on: recordedOn,
          price,
          change_amount:
            changeAmount !== null && Number.isFinite(changeAmount)
              ? changeAmount
              : null,
          change_percent:
            changePercent !== null && Number.isFinite(changePercent)
              ? changePercent
              : null,
          created_by: actor.id,
          updated_by: actor.id,
        });
      }

      upsertedCount += 1;
    }
  });

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'admin',
    action: 'update',
    status: 'success',
    referenceId: companyId,
    referenceType: 'company_price_history',
    meta: { stage: 'company_price_history_upsert', upsertedCount },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return listCompanyPriceHistory({
    companyId,
    query: { limit: payload.limit || 200 },
  });
}

module.exports = {
  listCompanyPriceHistory,
  upsertCompanyPriceHistory,
};
