const UNLISTED_SHARES = [
  {
    companyName: 'National Stock Exchange Ltd',
    name: 'National Stock Exchange Ltd',
    type: 'unlisted_share',
    source: 'system',
    price: 1935.01,
    available_qty: 5000,
    min_purchase_qty: 2,
    settlement_date: '2024-04-17',
    display_order: 1,
    status: 'active',
    pricing_tiers: [
      { min_qty: 2, max_qty: 25, rate_per_share: 1935.01, sort_order: 0 },
      { min_qty: 26, max_qty: 49, rate_per_share: 1915.01, sort_order: 1 },
      { min_qty: 50, max_qty: null, rate_per_share: 1905.01, sort_order: 2 },
    ],
  },
  {
    companyName: 'Zepto',
    name: 'Zepto CCPS',
    type: 'unlisted_share',
    source: 'system',
    price: 720.5,
    available_qty: 10000,
    min_purchase_qty: 5,
    settlement_date: '2024-04-20',
    display_order: 2,
    status: 'active',
    pricing_tiers: [
      { min_qty: 5, max_qty: 49, rate_per_share: 720.5, sort_order: 0 },
      { min_qty: 50, max_qty: 99, rate_per_share: 705.25, sort_order: 1 },
      { min_qty: 100, max_qty: null, rate_per_share: 699.0, sort_order: 2 },
    ],
  },
  {
    companyName: 'Blinkit (Zomato)',
    name: 'Blinkit Pvt Equity',
    type: 'unlisted_share',
    source: 'external',
    price: 545.75,
    available_qty: 8000,
    min_purchase_qty: 10,
    settlement_date: '2024-04-25',
    display_order: 3,
    status: 'active',
    pricing_tiers: [
      { min_qty: 10, max_qty: 49, rate_per_share: 545.75, sort_order: 0 },
      { min_qty: 50, max_qty: 199, rate_per_share: 532.1, sort_order: 1 },
      { min_qty: 200, max_qty: null, rate_per_share: 525.0, sort_order: 2 },
    ],
  },
  {
    companyName: 'OYO',
    name: 'OYO Series F',
    type: 'unlisted_share',
    source: 'system',
    price: 85.4,
    available_qty: 25000,
    min_purchase_qty: 20,
    settlement_date: '2024-04-22',
    display_order: 4,
    status: 'active',
    pricing_tiers: [
      { min_qty: 20, max_qty: 99, rate_per_share: 85.4, sort_order: 0 },
      { min_qty: 100, max_qty: 499, rate_per_share: 82.25, sort_order: 1 },
      { min_qty: 500, max_qty: null, rate_per_share: 80.0, sort_order: 2 },
    ],
  },
];

async function getSeedActorId(knex) {
  const admin = await knex('users')
    .whereIn('role', ['superadmin', 'admin'])
    .whereNull('deleted_at')
    .orderBy('id', 'asc')
    .first();

  return admin?.id ?? null;
}

async function getCompanyIdByName(knex, name) {
  if (!name) return null;

  const company = await knex('unlisted_companies')
    .where({ name })
    .whereNull('deleted_at')
    .first();

  return company?.id ?? null;
}

async function upsertUnlistedShare(knex, asset, actorId) {
  const companyId = await getCompanyIdByName(knex, asset.companyName);

  const existing = await knex('unlisted_shares')
    .where({ name: asset.name, type: asset.type })
    .whereNull('deleted_at')
    .first();

  const row = {
    unlisted_company_id: companyId,
    type: asset.type,
    source: asset.source,
    name: asset.name,
    price: asset.price,
    available_qty: asset.available_qty,
    min_purchase_qty: asset.min_purchase_qty,
    settlement_date: asset.settlement_date,
    display_order: asset.display_order,
    status: asset.status,
    is_private: false,
    updated_by: actorId,
    updated_at: knex.fn.now(),
  };

  let unlistedShareId;

  if (existing) {
    await knex('unlisted_shares').where({ id: existing.id }).update(row);
    unlistedShareId = existing.id;
  } else {
    const [inserted] = await knex('unlisted_shares')
      .insert({
        ...row,
        created_by: actorId,
      })
      .returning(['id']);
    unlistedShareId = inserted.id;
  }

  await knex('unlisted_share_pricing_tiers').where({ unlisted_share_id: unlistedShareId }).del();

  if (asset.pricing_tiers?.length) {
    await knex('unlisted_share_pricing_tiers').insert(
      asset.pricing_tiers.map((tier) => ({
        unlisted_share_id: unlistedShareId,
        min_qty: tier.min_qty,
        max_qty: tier.max_qty,
        rate_per_share: tier.rate_per_share,
        is_active: true,
        sort_order: tier.sort_order,
      }))
    );
  }
}

exports.seed = async function (knex) {
  const actorId = await getSeedActorId(knex);

  for (const share of UNLISTED_SHARES) {
    await upsertUnlistedShare(knex, share, actorId);
  }
};
