exports.up = function (knex) {
  return knex.schema.createTable('unlisted_share_shareholding_patterns', (table) => {
    table.bigIncrements('id').primary();
    table
      .bigInteger('unlisted_share_id')
      .notNullable()
      .references('id')
      .inTable('unlisted_shares')
      .onDelete('CASCADE');
    table.string('fiscal_year', 20).notNullable();
    table.string('category', 255).notNullable();
    table.decimal('percentage', 6, 2).notNullable();
    table.integer('sort_order').defaultTo(0);
    table.timestamps(true, true);
    table.index(['unlisted_share_id']);
    table.index(['unlisted_share_id', 'fiscal_year']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTableIfExists('unlisted_share_shareholding_patterns');
};
