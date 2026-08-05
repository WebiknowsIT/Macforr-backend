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

exports.down = async function (knex) {
  const hasCompanyId = await knex.schema.hasColumn('assets', 'company_id');
  const hasMinPurchaseQty = await knex.schema.hasColumn('assets', 'min_purchase_qty');
  const hasSettlementDate = await knex.schema.hasColumn('assets', 'settlement_date');
  const hasDisplayOrder = await knex.schema.hasColumn('assets', 'display_order');

  if (hasCompanyId || hasMinPurchaseQty || hasSettlementDate || hasDisplayOrder) {
    await knex.schema.alterTable('assets', (table) => {
      if (hasCompanyId) {
        table.dropIndex(['company_id']);
        table.dropColumn('company_id');
      }
      if (hasMinPurchaseQty) {
        table.dropColumn('min_purchase_qty');
      }
      if (hasSettlementDate) {
        table.dropColumn('settlement_date');
      }
      if (hasDisplayOrder) {
        table.dropColumn('display_order');
      }
    });
  }
};
