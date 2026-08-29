/**
 * Merge reel_campaigns into reels (1:1 sponsorship fields on the creative row).
 */
exports.up = async function (knex) {
  const columns = [
    ['business_type', (table) => table.string('business_type', 20).nullable()],
    [
      'category_id',
      (table) =>
        table.bigInteger('category_id').nullable().references('id').inTable('categories').onDelete('SET NULL'),
    ],
    [
      'subcategory_id',
      (table) =>
        table
          .bigInteger('subcategory_id')
          .nullable()
          .references('id')
          .inTable('subcategories')
          .onDelete('SET NULL'),
    ],
    [
      'state_id',
      (table) => table.bigInteger('state_id').nullable().references('id').inTable('states').onDelete('SET NULL'),
    ],
    [
      'city_id',
      (table) => table.bigInteger('city_id').nullable().references('id').inTable('cities').onDelete('SET NULL'),
    ],
    ['turnover_band', (table) => table.string('turnover_band', 40).nullable()],
    ['daily_budget', (table) => table.decimal('daily_budget', 12, 2).nullable()],
    ['duration_days', (table) => table.integer('duration_days').nullable()],
    ['starts_on', (table) => table.date('starts_on').nullable()],
    ['ends_on', (table) => table.date('ends_on').nullable()],
    ['total_amount', (table) => table.decimal('total_amount', 12, 2).nullable()],
    ['rank', (table) => table.integer('rank').nullable()],
    ['platform_fee', (table) => table.decimal('platform_fee', 12, 2).nullable().defaultTo(0)],
    ['gst_amount', (table) => table.decimal('gst_amount', 12, 2).nullable().defaultTo(0)],
    ['payable_amount', (table) => table.decimal('payable_amount', 12, 2).nullable()],
    ['paid_amount', (table) => table.decimal('paid_amount', 12, 2).nullable().defaultTo(0)],
    ['payment_status', (table) => table.string('payment_status', 20).nullable()],
    ['paid_at', (table) => table.timestamp('paid_at').nullable()],
  ];

  for (const [name, addColumn] of columns) {
    if (!(await knex.schema.hasColumn('reels', name))) {
      await knex.schema.alterTable('reels', (table) => addColumn(table));
    }
  }

  await knex.raw('CREATE INDEX IF NOT EXISTS reels_rank_index ON reels (rank)');
  await knex.raw('CREATE INDEX IF NOT EXISTS reels_payment_status_index ON reels (payment_status)');
  await knex.raw('CREATE INDEX IF NOT EXISTS reels_ends_on_index ON reels (ends_on)');

  if (await knex.schema.hasTable('reel_campaigns')) {
    const campaigns = await knex('reel_campaigns').select('*');

    for (const camp of campaigns) {
      await knex('reels')
        .where({ id: camp.reel_id })
        .update({
          business_type: camp.business_type,
          category_id: camp.category_id,
          subcategory_id: camp.subcategory_id,
          state_id: camp.state_id,
          city_id: camp.city_id,
          turnover_band: camp.turnover_band,
          daily_budget: camp.daily_budget,
          duration_days: camp.duration_days,
          starts_on: camp.starts_on,
          ends_on: camp.ends_on,
          total_amount: camp.total_amount,
          rank: camp.rank,
          platform_fee: camp.platform_fee,
          gst_amount: camp.gst_amount,
          payable_amount: camp.payable_amount,
          paid_amount: camp.paid_amount,
          payment_status: camp.payment_status,
          paid_at: camp.paid_at,
          status: camp.status || 'active',
          updated_at: knex.fn.now(),
        });
    }

    await knex.schema.dropTableIfExists('reel_campaigns');
  }
};

exports.down = async function (knex) {
  if (!(await knex.schema.hasTable('reel_campaigns'))) {
    await knex.schema.createTable('reel_campaigns', (table) => {
      table.bigIncrements('id').primary();
      table
        .bigInteger('reel_id')
        .notNullable()
        .unique()
        .references('id')
        .inTable('reels')
        .onDelete('CASCADE');
      table
        .bigInteger('corporate_id')
        .notNullable()
        .references('id')
        .inTable('corporates')
        .onDelete('CASCADE');
      table.string('business_type', 20).nullable();
      table
        .bigInteger('category_id')
        .nullable()
        .references('id')
        .inTable('categories')
        .onDelete('SET NULL');
      table
        .bigInteger('subcategory_id')
        .nullable()
        .references('id')
        .inTable('subcategories')
        .onDelete('SET NULL');
      table.string('turnover_band', 40).nullable();
      table.decimal('daily_budget', 12, 2).notNullable();
      table.integer('duration_days').notNullable();
      table.date('starts_on').nullable();
      table.date('ends_on').nullable();
      table.decimal('total_amount', 12, 2).notNullable();
      table.string('status', 20).notNullable().defaultTo('active');
      table.integer('rank').nullable();
      table.decimal('platform_fee', 12, 2).notNullable().defaultTo(0);
      table.decimal('gst_amount', 12, 2).notNullable().defaultTo(0);
      table.decimal('payable_amount', 12, 2).nullable();
      table.decimal('paid_amount', 12, 2).notNullable().defaultTo(0);
      table.string('payment_status', 20).notNullable().defaultTo('paid');
      table.timestamp('paid_at').nullable();
      table.bigInteger('state_id').nullable().references('id').inTable('states').onDelete('SET NULL');
      table.bigInteger('city_id').nullable().references('id').inTable('cities').onDelete('SET NULL');
      table.timestamps(true, true);
      table.index(['corporate_id']);
      table.index(['status']);
      table.index(['ends_on']);
    });

    const reels = await knex('reels').whereNotNull('daily_budget').select('*');
    for (const reel of reels) {
      await knex('reel_campaigns').insert({
        reel_id: reel.id,
        corporate_id: reel.corporate_id,
        business_type: reel.business_type,
        category_id: reel.category_id,
        subcategory_id: reel.subcategory_id,
        state_id: reel.state_id,
        city_id: reel.city_id,
        turnover_band: reel.turnover_band,
        daily_budget: reel.daily_budget,
        duration_days: reel.duration_days,
        starts_on: reel.starts_on,
        ends_on: reel.ends_on,
        total_amount: reel.total_amount,
        status: reel.status === 'completed' ? 'completed' : 'active',
        rank: reel.rank,
        platform_fee: reel.platform_fee || 0,
        gst_amount: reel.gst_amount || 0,
        payable_amount: reel.payable_amount,
        paid_amount: reel.paid_amount || 0,
        payment_status: reel.payment_status || 'paid',
        paid_at: reel.paid_at,
        created_at: reel.created_at,
        updated_at: reel.updated_at,
      });
    }
  }

  const dropColumns = [
    'business_type',
    'category_id',
    'subcategory_id',
    'state_id',
    'city_id',
    'turnover_band',
    'daily_budget',
    'duration_days',
    'starts_on',
    'ends_on',
    'total_amount',
    'rank',
    'platform_fee',
    'gst_amount',
    'payable_amount',
    'paid_amount',
    'payment_status',
    'paid_at',
  ];

  for (const name of dropColumns) {
    if (await knex.schema.hasColumn('reels', name)) {
      await knex.schema.alterTable('reels', (table) => {
        table.dropColumn(name);
      });
    }
  }
};
