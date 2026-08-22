/**
 * Corporate networking: add-reel campaigns (replaces sponsored Story ads).
 * Creative stays on `reels`; targeting + sponsorship live on `reel_campaigns`.
 */
exports.up = async function (knex) {
  const reelColumns = [
    ['creative_type', (table) => table.string('creative_type', 20).notNullable().defaultTo('video')],
    ['description', (table) => table.string('description', 160).nullable()],
    ['cta_label', (table) => table.string('cta_label', 40).nullable()],
    ['source', (table) => table.string('source', 20).notNullable().defaultTo('admin')],
  ];

  for (const [name, addColumn] of reelColumns) {
    if (!(await knex.schema.hasColumn('reels', name))) {
      await knex.schema.alterTable('reels', (table) => addColumn(table));
    }
  }

  if (await knex.schema.hasTable('reel_campaigns')) {
    return;
  }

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
      .bigInteger('industry_id')
      .nullable()
      .references('id')
      .inTable('industries')
      .onDelete('SET NULL');
    table
      .bigInteger('sub_category_id')
      .nullable()
      .references('id')
      .inTable('sub_categories')
      .onDelete('SET NULL');
    table.string('turnover_band', 40).nullable();
    table.decimal('daily_budget', 12, 2).notNullable();
    table.integer('duration_days').notNullable();
    table.date('starts_on').nullable();
    table.date('ends_on').nullable();
    table.decimal('total_amount', 12, 2).notNullable();
    table.string('status', 20).notNullable().defaultTo('active');
    table.timestamps(true, true);
    table.index(['corporate_id']);
    table.index(['status']);
    table.index(['ends_on']);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('reel_campaigns');

  const dropColumns = ['creative_type', 'description', 'cta_label', 'source'];
  for (const name of dropColumns) {
    if (await knex.schema.hasColumn('reels', name)) {
      await knex.schema.alterTable('reels', (table) => {
        table.dropColumn(name);
      });
    }
  }
};
