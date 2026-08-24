/**
 * State master + city (coverages) belong to a state.
 * Reel campaigns target state/city instead of turnover.
 */
exports.up = async function (knex) {
  const hasStates = await knex.schema.hasTable('states');
  if (!hasStates) {
    await knex.schema.createTable('states', (table) => {
      table.bigIncrements('id').primary();
      table.string('name', 120).notNullable();
      table.string('slug', 140).notNullable().unique();
      table.text('description').nullable();
      table.integer('display_order').defaultTo(0);
      table.enu('status', ['active', 'inactive']).defaultTo('active');
      table.bigInteger('created_by').nullable().references('id').inTable('users');
      table.bigInteger('updated_by').nullable().references('id').inTable('users');
      table.timestamps(true, true);
      table.timestamp('deleted_at').nullable();
      table.index(['status']);
      table.index(['display_order']);
    });
  }

  if (!(await knex.schema.hasColumn('coverages', 'state_id'))) {
    await knex.schema.alterTable('coverages', (table) => {
      table
        .bigInteger('state_id')
        .nullable()
        .references('id')
        .inTable('states')
        .onDelete('SET NULL');
      table.index(['state_id']);
    });
  }

  const campaignColumns = [
    [
      'state_id',
      (table) =>
        table
          .bigInteger('state_id')
          .nullable()
          .references('id')
          .inTable('states')
          .onDelete('SET NULL'),
    ],
    [
      'city_id',
      (table) =>
        table
          .bigInteger('city_id')
          .nullable()
          .references('id')
          .inTable('coverages')
          .onDelete('SET NULL'),
    ],
  ];

  for (const [name, addColumn] of campaignColumns) {
    if (await knex.schema.hasTable('reel_campaigns')) {
      if (!(await knex.schema.hasColumn('reel_campaigns', name))) {
        await knex.schema.alterTable('reel_campaigns', (table) => addColumn(table));
      }
    }
  }

  const stateSeeds = [
    { name: 'Andhra Pradesh', slug: 'andhra-pradesh', order: 1 },
    { name: 'Delhi', slug: 'delhi', order: 2 },
    { name: 'Gujarat', slug: 'gujarat', order: 3 },
    { name: 'Karnataka', slug: 'karnataka', order: 4 },
    { name: 'Maharashtra', slug: 'maharashtra', order: 5 },
    { name: 'Tamil Nadu', slug: 'tamil-nadu', order: 6 },
    { name: 'Telangana', slug: 'telangana', order: 7 },
    { name: 'Uttar Pradesh', slug: 'uttar-pradesh', order: 8 },
    { name: 'West Bengal', slug: 'west-bengal', order: 9 },
  ];

  const stateIds = {};
  for (const row of stateSeeds) {
    const existing = await knex('states').where({ slug: row.slug }).first();
    if (existing) {
      stateIds[row.slug] = existing.id;
      continue;
    }
    const inserted = await knex('states')
      .insert({
        name: row.name,
        slug: row.slug,
        display_order: row.order,
        status: 'active',
        created_at: knex.fn.now(),
        updated_at: knex.fn.now(),
      })
      .returning('id');
    stateIds[row.slug] = Number(inserted[0]?.id || inserted[0]);
  }

  const cityStateMap = {
    bengaluru: 'karnataka',
    hyderabad: 'telangana',
    chennai: 'tamil-nadu',
    mumbai: 'maharashtra',
    'delhi-ncr': 'delhi',
  };

  for (const [citySlug, stateSlug] of Object.entries(cityStateMap)) {
    const stateId = stateIds[stateSlug];
    if (!stateId) continue;
    await knex('coverages').where({ slug: citySlug }).update({
      state_id: stateId,
      updated_at: knex.fn.now(),
    });
  }
};

exports.down = async function (knex) {
  if (await knex.schema.hasTable('reel_campaigns')) {
    for (const name of ['city_id', 'state_id']) {
      if (await knex.schema.hasColumn('reel_campaigns', name)) {
        await knex.schema.alterTable('reel_campaigns', (table) => {
          table.dropColumn(name);
        });
      }
    }
  }

  if (await knex.schema.hasColumn('coverages', 'state_id')) {
    await knex.schema.alterTable('coverages', (table) => {
      table.dropColumn('state_id');
    });
  }

  await knex.schema.dropTableIfExists('states');
};
