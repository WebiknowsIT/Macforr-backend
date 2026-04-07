/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function(knex) {
  return knex.schema.createTable('investments', (table) => {
    table.bigIncrements('id').primary();

    table.bigInteger('user_id')
      .notNullable()
      .references('id')
      .inTable('users');

    table.bigInteger('investor_id')
      .nullable()
      .references('id')
      .inTable('investors');

    table.bigInteger('asset_id')
      .notNullable()
      .references('id')
      .inTable('assets');

    table.bigInteger('transaction_id')
      .nullable()
      .references('id')
      .inTable('transactions');

    table.decimal('amount', 14, 2).notNullable();
    table.decimal('quantity', 12, 2).notNullable();
    table.decimal('average_price', 12, 2).notNullable();
    table.decimal('current_value', 14, 2).nullable();

    table.enu('status', [
      'pending',
      'active',
      'closed',
      'cancelled'
    ]).defaultTo('pending');

    table.timestamp('invested_at').defaultTo(knex.fn.now());

    table.bigInteger('created_by')
      .nullable()
      .references('id')
      .inTable('users');

    table.bigInteger('updated_by')
      .nullable()
      .references('id')
      .inTable('users');

    table.timestamps(true, true);
    table.timestamp('deleted_at').nullable();

    table.index(['user_id']);
    table.index(['investor_id']);
    table.index(['asset_id']);
    table.index(['transaction_id']);
    table.index(['status']);
  });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function(knex) {
  return knex.schema.dropTable('investments');
};
