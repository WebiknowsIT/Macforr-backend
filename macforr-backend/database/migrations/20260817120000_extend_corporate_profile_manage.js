/**
 * Corporate Profile Manage — extra profile fields + portfolio holdings.
 */
exports.up = async function (knex) {
  await knex.schema.alterTable('corporates', (table) => {
    table.text('bio').nullable();
    table.string('work_location', 255).nullable();
    table.string('intro_video_url', 500).nullable();
    table.boolean('is_profile_verified').notNullable().defaultTo(false);
    table.boolean('boost_enabled').notNullable().defaultTo(false);
    table.string('boost_message', 500).nullable();
    table.integer('boost_discount_percent').nullable();
  });

  await knex.schema.createTable('corporate_portfolio_holdings', (table) => {
    table.bigIncrements('id').primary();
    table
      .bigInteger('corporate_id')
      .notNullable()
      .references('id')
      .inTable('corporates')
      .onDelete('CASCADE');
    table
      .enu('type', ['gold', 'silver', 'unlisted_share', 'fd', 'ipo'])
      .notNullable();
    table.string('name', 255).notNullable();
    table.decimal('invested_amount', 14, 2).notNullable().defaultTo(0);
    table.decimal('current_value', 14, 2).notNullable().defaultTo(0);
    table.decimal('change_percent', 8, 2).nullable().defaultTo(0);
    table.jsonb('meta').nullable();
    table.enu('status', ['active', 'inactive']).notNullable().defaultTo('active');
    table.timestamps(true, true);
    table.timestamp('deleted_at').nullable();
    table.index(['corporate_id']);
    table.index(['type']);
    table.index(['status']);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('corporate_portfolio_holdings');

  const columns = [
    'bio',
    'work_location',
    'intro_video_url',
    'is_profile_verified',
    'boost_enabled',
    'boost_message',
    'boost_discount_percent',
  ];
  const toDrop = [];

  for (const column of columns) {
    if (await knex.schema.hasColumn('corporates', column)) {
      toDrop.push(column);
    }
  }

  if (toDrop.length) {
    await knex.schema.alterTable('corporates', (table) => {
      for (const column of toDrop) {
        table.dropColumn(column);
      }
    });
  }
};
