exports.up = function (knex) {
  return knex.schema.createTable('company_documents', (table) => {
    table.bigIncrements('id').primary();
    table
      .bigInteger('company_id')
      .notNullable()
      .references('id')
      .inTable('companies')
      .onDelete('CASCADE');
    table.string('category', 120).notNullable();
    table.string('label', 255).notNullable();
    table.string('file_url', 500).notNullable();
    table.integer('sort_order').defaultTo(0);
    table.timestamps(true, true);
    table.index(['company_id']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTableIfExists('company_documents');
};
