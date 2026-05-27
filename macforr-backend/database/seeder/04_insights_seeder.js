const INSIGHTS = [
  {
    companyName: 'National Stock Exchange Ltd',
    assetName: 'National Stock Exchange Ltd',
    title: 'NSE valuation remains resilient amid strong derivatives growth',
    summary:
      'Higher derivatives turnover and listing pipeline are supporting medium-term valuation strength for NSE.',
    content:
      'NSE continues to show robust operating momentum with strong derivatives volume and resilient cash market participation. The exchange has maintained stable margins while investing in market infrastructure upgrades.',
    article_url: 'https://www.example.com/insights/nse-valuation-growth',
    thumbnail_url: 'https://placehold.co/600x300/1e293b/ffffff?text=NSE+Insight',
    status: 'published',
    is_featured: true,
    published_at: '2026-05-20T10:00:00Z',
  },
  {
    companyName: 'Zepto',
    assetName: 'Zepto CCPS',
    title: 'Quick commerce demand supports Zepto private market interest',
    summary:
      'Investors are tracking unit economics improvement and city-level profitability as key valuation drivers.',
    content:
      'Zepto has expanded dark-store efficiency and improved order density in major cities. Sustained execution on delivery times and margin control remains the critical metric for private market confidence.',
    article_url: 'https://www.example.com/insights/zepto-demand-outlook',
    thumbnail_url: 'https://placehold.co/600x300/7c3aed/ffffff?text=Zepto+Insight',
    status: 'published',
    is_featured: true,
    published_at: '2026-05-22T09:00:00Z',
  },
  {
    companyName: 'OYO',
    assetName: 'OYO Series F',
    title: 'Hospitality recovery keeps OYO on investor radar',
    summary:
      'Improved occupancy trends and operating discipline are key themes in current unlisted market discussions.',
    content:
      'OYO’s operating outlook is linked to sustained travel demand and partner retention in key geographies. Cost rationalization and platform monetization remain essential for long-term rerating.',
    article_url: 'https://www.example.com/insights/oyo-hospitality-recovery',
    thumbnail_url: 'https://placehold.co/600x300/ef4444/ffffff?text=OYO+Insight',
    status: 'published',
    is_featured: false,
    published_at: '2026-05-24T11:30:00Z',
  },
];

async function findCompanyId(knex, companyName) {
  if (!companyName) return null;
  const company = await knex('unlisted_companies')
    .where({ name: companyName })
    .whereNull('deleted_at')
    .first();
  return company?.id ?? null;
}

async function findUnlistedShareId(knex, shareName) {
  if (!shareName) return null;
  const share = await knex('unlisted_shares')
    .where({ name: shareName })
    .whereNull('deleted_at')
    .first();
  return share?.id ?? null;
}

async function getActorId(knex) {
  const user = await knex('users')
    .whereIn('role', ['superadmin', 'admin'])
    .whereNull('deleted_at')
    .orderBy('id', 'asc')
    .first();
  return user?.id ?? null;
}

exports.seed = async function (knex) {
  const actorId = await getActorId(knex);

  for (const item of INSIGHTS) {
    const companyId = await findCompanyId(knex, item.companyName);
    const unlistedShareId = await findUnlistedShareId(knex, item.assetName);

    const existing = await knex('insights')
      .where({ title: item.title })
      .whereNull('deleted_at')
      .first();

    const row = {
      unlisted_company_id: companyId,
      unlisted_share_id: unlistedShareId,
      title: item.title,
      summary: item.summary,
      content: item.content,
      article_url: item.article_url,
      thumbnail_url: item.thumbnail_url,
      status: item.status,
      is_featured: item.is_featured,
      published_at: item.published_at,
      updated_by: actorId,
      updated_at: knex.fn.now(),
      deleted_at: null,
    };

    if (existing) {
      await knex('insights').where({ id: existing.id }).update(row);
    } else {
      await knex('insights').insert({
        ...row,
        created_by: actorId,
      });
    }
  }
};
