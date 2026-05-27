exports.up = function (knex) {
  return knex.schema.createTable('company_price_history', (table) => {
    table.bigIncrements('id').primary();
    table
      .bigInteger('company_id')
      .notNullable()
      .references('id')
      .inTable('companies')
      .onDelete('CASCADE');
    table
      .bigInteger('asset_id')
      .nullable()
      .references('id')
      .inTable('assets')
      .onDelete('SET NULL');
    table.date('recorded_on').notNullable();
    table.decimal('price', 12, 2).notNullable();
    table.decimal('change_amount', 12, 2).nullable();
    table.decimal('change_percent', 8, 2).nullable();
    table.bigInteger('created_by').nullable().references('id').inTable('users');
    table.bigInteger('updated_by').nullable().references('id').inTable('users');
    table.timestamps(true, true);
    table.index(['company_id']);
    table.index(['asset_id']);
    table.index(['recorded_on']);
    table.unique(['company_id', 'asset_id', 'recorded_on']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTableIfExists('company_price_history');
};
