async function upsertLookup(knex, table, rows) {
  for (const row of rows) {
    const existing = await knex(table).where({ slug: row.slug }).first();

    if (existing) {
      await knex(table)
        .where({ id: existing.id })
        .update({
          name: row.name,
          description: row.description || null,
          display_order: row.display_order || 0,
          status: 'active',
          deleted_at: null,
          updated_at: knex.fn.now(),
        });
    } else {
      await knex(table).insert({
        ...row,
        status: 'active',
        created_at: knex.fn.now(),
        updated_at: knex.fn.now(),
      });
    }
  }
}

exports.seed = async function (knex) {
  await upsertLookup(knex, 'categories', [
    {
      name: 'Biotechnology',
      slug: 'biotechnology',
      description: 'Biotech and life sciences.',
      display_order: 1,
    },
    {
      name: 'Technology',
      slug: 'technology',
      description: 'Software and technology companies.',
      display_order: 2,
    },
    {
      name: 'Finance',
      slug: 'finance',
      description: 'Banking and financial services.',
      display_order: 3,
    },
    {
      name: 'Agriculture',
      slug: 'agriculture',
      description: 'Farming and agribusiness.',
      display_order: 4,
    },
  ]);

  const industries = await knex('categories').whereNull('deleted_at').select('id', 'slug');
  const industryBySlug = Object.fromEntries(industries.map((row) => [row.slug, row.id]));

  const subCategories = [
    {
      category_id: industryBySlug.biotechnology || null,
      name: 'AgriTech',
      slug: 'agritech',
      description: 'Agriculture technology solutions.',
      display_order: 1,
    },
    {
      category_id: industryBySlug.technology || null,
      name: 'SaaS',
      slug: 'saas',
      description: 'Software as a service.',
      display_order: 2,
    },
    {
      category_id: industryBySlug.finance || null,
      name: 'FinTech',
      slug: 'fintech',
      description: 'Financial technology.',
      display_order: 3,
    },
    {
      category_id: industryBySlug.agriculture || null,
      name: 'Precision Farming',
      slug: 'precision-farming',
      description: 'Data-driven farming practices.',
      display_order: 4,
    },
  ];

  for (const row of subCategories) {
    const existing = await knex('subcategories').where({ slug: row.slug }).first();

    if (existing) {
      await knex('subcategories')
        .where({ id: existing.id })
        .update({
          category_id: row.category_id,
          name: row.name,
          description: row.description,
          display_order: row.display_order,
          status: 'active',
          deleted_at: null,
          updated_at: knex.fn.now(),
        });
    } else {
      await knex('subcategories').insert({
        ...row,
        status: 'active',
        created_at: knex.fn.now(),
        updated_at: knex.fn.now(),
      });
    }
  }

  await upsertLookup(knex, 'business_types', [
    {
      name: 'Goods',
      slug: 'goods',
      description: 'Company sells products or goods.',
      display_order: 1,
    },
    {
      name: 'Services',
      slug: 'services',
      description: 'Company provides services.',
      display_order: 2,
    },
    {
      name: 'Both',
      slug: 'both',
      description: 'Company sells goods and provides services.',
      display_order: 3,
    },
  ]);

  const hasGeoTable = await knex.schema.hasTable('operating_geographies');
  if (hasGeoTable) {
    await upsertLookup(knex, 'operating_geographies', [
      { name: 'Mumbai', slug: 'mumbai', display_order: 1 },
      { name: 'Maharashtra', slug: 'maharashtra', display_order: 2 },
      { name: 'International', slug: 'international', display_order: 3 },
      { name: 'Other', slug: 'other', display_order: 4 },
    ]);
  }

  await upsertLookup(knex, 'cities', [
    { name: 'Bengaluru', slug: 'bengaluru', display_order: 1 },
    { name: 'Hyderabad', slug: 'hyderabad', display_order: 2 },
    { name: 'Chennai', slug: 'chennai', display_order: 3 },
    { name: 'Mumbai', slug: 'mumbai', display_order: 4 },
    { name: 'Delhi NCR', slug: 'delhi-ncr', display_order: 5 },
    { name: 'India', slug: 'india', display_order: 6 },
  ]);
};
