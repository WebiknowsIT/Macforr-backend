exports.up = function (knex) {
  return knex.schema.createTable('company_fundamentals', (table) => {
    table.bigIncrements('id').primary();
    table
      .bigInteger('company_id')
      .notNullable()
      .unique()
      .references('id')
      .inTable('companies')
      .onDelete('CASCADE');
    table.string('exchange', 120).nullable();
    table.string('market_cap', 120).nullable();
    table.decimal('pe_ratio', 12, 2).nullable();
    table.decimal('pb_ratio', 12, 2).nullable();
    table.decimal('roe', 12, 2).nullable();
    table.decimal('dividend_yield', 12, 2).nullable();
    table.decimal('face_value', 12, 2).nullable();
    table.decimal('eps', 12, 2).nullable();
    table.timestamps(true, true);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTableIfExists('company_fundamentals');
};
