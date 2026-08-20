/**
 * Operating geography master + company-profile fields for onboarding step 4.
 */
exports.up = async function (knex) {
  const hasGeoTable = await knex.schema.hasTable('operating_geographies');
  if (!hasGeoTable) {
    await knex.schema.createTable('operating_geographies', (table) => {
      table.bigIncrements('id').primary();
      table.string('name', 120).notNullable();
      table.string('slug', 140).notNullable().unique();
      table.text('description').nullable();
      table.boolean('requires_specify').notNullable().defaultTo(false);
      table.integer('display_order').defaultTo(0);
      table.enu('status', ['active', 'inactive']).defaultTo('active');
      table.timestamp('deleted_at').nullable();
      table.timestamps(true, true);
      table.index(['status']);
      table.index(['display_order']);
    });
  }

  const hasLinkTable = await knex.schema.hasTable('corporate_operating_geographies');
  if (!hasLinkTable) {
    await knex.schema.createTable('corporate_operating_geographies', (table) => {
      table.bigIncrements('id').primary();
      table
        .bigInteger('corporate_id')
        .notNullable()
        .references('id')
        .inTable('corporates')
        .onDelete('CASCADE');
      table
        .bigInteger('geography_id')
        .notNullable()
        .references('id')
        .inTable('operating_geographies')
        .onDelete('CASCADE');
      table.string('specify', 255).nullable();
      table.timestamps(true, true);
      table.unique(['corporate_id', 'geography_id']);
      table.index(['corporate_id']);
    });
  }

  const extraColumns = [
    ['turnover_band', (table) => table.string('turnover_band', 40).nullable()],
    ['contact_phone', (table) => table.string('contact_phone', 20).nullable()],
    ['business_email', (table) => table.string('business_email', 255).nullable()],
    ['other_social_url', (table) => table.string('other_social_url', 255).nullable()],
    ['google_maps_url', (table) => table.string('google_maps_url', 500).nullable()],
    ['address_line_1', (table) => table.string('address_line_1', 255).nullable()],
    ['address_line_2', (table) => table.string('address_line_2', 255).nullable()],
    ['state', (table) => table.string('state', 120).nullable()],
    ['city', (table) => table.string('city', 120).nullable()],
    ['pin_code', (table) => table.string('pin_code', 20).nullable()],
    ['presentation_url', (table) => table.string('presentation_url', 500).nullable()],
    ['established_on', (table) => table.date('established_on').nullable()],
  ];

  for (const [name, addColumn] of extraColumns) {
    if (!(await knex.schema.hasColumn('corporates', name))) {
      await knex.schema.alterTable('corporates', (table) => addColumn(table));
    }
  }

  async function upsertLookup(table, slug, data) {
    const existing = await knex(table).where({ slug }).first();
    if (existing) {
      await knex(table)
        .where({ id: existing.id })
        .update({
          ...data,
          status: 'active',
          deleted_at: null,
          updated_at: knex.fn.now(),
        });
      return Number(existing.id);
    }

    const inserted = await knex(table)
      .insert({
        slug,
        ...data,
        status: 'active',
        created_at: knex.fn.now(),
        updated_at: knex.fn.now(),
      })
      .returning('id');

    return Number(inserted[0]?.id || inserted[0]);
  }

  await upsertLookup('business_types', 'goods', {
    name: 'Goods',
    description: 'Company sells products or goods.',
    display_order: 1,
  });
  await upsertLookup('business_types', 'services', {
    name: 'Services',
    description: 'Company provides services.',
    display_order: 2,
  });

  const industrySeeds = [
    { slug: 'technology', name: 'Technology', order: 1 },
    { slug: 'finance', name: 'Finance', order: 2 },
    { slug: 'manufacturing', name: 'Manufacturing', order: 3 },
    { slug: 'healthcare', name: 'Healthcare', order: 4 },
    { slug: 'agriculture', name: 'Agriculture', order: 5 },
    { slug: 'retail', name: 'Retail', order: 6 },
    { slug: 'energy', name: 'Energy', order: 7 },
    { slug: 'education', name: 'Education', order: 8 },
    { slug: 'logistics', name: 'Logistics', order: 9 },
    { slug: 'real-estate', name: 'Real Estate', order: 10 },
  ];

  const industryIds = {};
  for (const row of industrySeeds) {
    industryIds[row.slug] = await upsertLookup('industries', row.slug, {
      name: row.name,
      description: row.name,
      display_order: row.order,
    });
  }

  const subSeeds = [
    { slug: 'saas', name: 'SaaS', industry: 'technology', order: 1 },
    { slug: 'it-services', name: 'IT Services', industry: 'technology', order: 2 },
    { slug: 'fintech', name: 'FinTech', industry: 'finance', order: 1 },
    { slug: 'nbfc', name: 'NBFC', industry: 'finance', order: 2 },
    { slug: 'auto-components', name: 'Auto Components', industry: 'manufacturing', order: 1 },
    { slug: 'pharma', name: 'Pharma', industry: 'healthcare', order: 1 },
    { slug: 'hospitals', name: 'Hospitals', industry: 'healthcare', order: 2 },
    { slug: 'agritech', name: 'AgriTech', industry: 'agriculture', order: 1 },
    { slug: 'ecommerce', name: 'E-commerce', industry: 'retail', order: 1 },
    { slug: 'renewable-energy', name: 'Renewable Energy', industry: 'energy', order: 1 },
    { slug: 'edtech', name: 'EdTech', industry: 'education', order: 1 },
    { slug: '3pl', name: '3PL', industry: 'logistics', order: 1 },
    { slug: 'commercial-realty', name: 'Commercial Realty', industry: 'real-estate', order: 1 },
  ];

  for (const row of subSeeds) {
    await upsertLookup('sub_categories', row.slug, {
      name: row.name,
      description: row.name,
      display_order: row.order,
      industry_id: industryIds[row.industry] || null,
    });
  }

  await upsertLookup('operating_geographies', 'mumbai', {
    name: 'Mumbai',
    description: 'Operates in Mumbai.',
    requires_specify: false,
    display_order: 1,
  });
  await upsertLookup('operating_geographies', 'maharashtra', {
    name: 'Maharashtra',
    description: 'Operates in Maharashtra.',
    requires_specify: false,
    display_order: 2,
  });
  await upsertLookup('operating_geographies', 'international', {
    name: 'International',
    description: 'Operates internationally.',
    requires_specify: false,
    display_order: 3,
  });
  await upsertLookup('operating_geographies', 'other', {
    name: 'Other',
    description: 'Other geography. Specify in free text.',
    requires_specify: true,
    display_order: 4,
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('corporate_operating_geographies');
  await knex.schema.dropTableIfExists('operating_geographies');

  const columns = [
    'established_on',
    'presentation_url',
    'pin_code',
    'city',
    'state',
    'address_line_2',
    'address_line_1',
    'google_maps_url',
    'other_social_url',
    'business_email',
    'contact_phone',
    'turnover_band',
  ];

  for (const column of columns) {
    if (await knex.schema.hasColumn('corporates', column)) {
      await knex.schema.alterTable('corporates', (table) => {
        table.dropColumn(column);
      });
    }
  }
};
