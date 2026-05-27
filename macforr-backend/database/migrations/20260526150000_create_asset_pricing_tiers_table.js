exports.up = function (knex) {
  return knex.schema.createTable('asset_pricing_tiers', (table) => {
    table.bigIncrements('id').primary();
    table
      .bigInteger('asset_id')
      .notNullable()
      .references('id')
      .inTable('assets')
      .onDelete('CASCADE');
    table.decimal('min_qty', 12, 2).notNullable();
    table.decimal('max_qty', 12, 2).nullable();
    table.decimal('rate_per_share', 12, 2).notNullable();
    table.boolean('is_active').defaultTo(true);
    table.integer('sort_order').defaultTo(0);
    table.timestamps(true, true);
    table.index(['asset_id']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTableIfExists('asset_pricing_tiers');
};
