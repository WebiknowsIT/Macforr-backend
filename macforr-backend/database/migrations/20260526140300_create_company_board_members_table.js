exports.up = function (knex) {
  return knex.schema.createTable('company_board_members', (table) => {
    table.bigIncrements('id').primary();
    table
      .bigInteger('company_id')
      .notNullable()
      .references('id')
      .inTable('companies')
      .onDelete('CASCADE');
    table.string('name', 255).notNullable();
    table.string('designation', 255).notNullable();
    table.integer('sort_order').defaultTo(0);
    table.timestamps(true, true);
    table.index(['company_id']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTableIfExists('company_board_members');
};
