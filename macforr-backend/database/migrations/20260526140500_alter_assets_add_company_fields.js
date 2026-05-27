exports.up = function (knex) {
  return knex.schema.alterTable('assets', (table) => {
    table
      .bigInteger('company_id')
      .nullable()
      .references('id')
      .inTable('companies');
    table.decimal('min_purchase_qty', 12, 2).defaultTo(1);
    table.date('settlement_date').nullable();
    table.integer('display_order').defaultTo(0);
    table.index(['company_id']);
  });
};

exports.down = function (knex) {
  return knex.schema.alterTable('assets', (table) => {
    table.dropIndex(['company_id']);
    table.dropColumn('company_id');
    table.dropColumn('min_purchase_qty');
    table.dropColumn('settlement_date');
    table.dropColumn('display_order');
  });
};
