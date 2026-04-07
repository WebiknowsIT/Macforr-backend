exports.up = function (knex) {
  return knex.schema.createTable('transactions', (table) => {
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
      .nullable()
      .references('id')
      .inTable('assets');

    table.bigInteger('request_id').nullable();

    table.decimal('amount', 14, 2).notNullable();
    table.decimal('price', 12, 2).nullable();
    table.decimal('quantity', 12, 2).nullable();

    table.enu('type', [
      'buy',
      'sell',
      'deposit',
      'withdrawal',
      'fee'
    ]).notNullable();

    table.enu('direction', ['credit', 'debit']).notNullable();

    table.enu('status', [
      'pending',
      'processing',
      'success',
      'failed',
      'cancelled'
    ]).defaultTo('pending');

    table.string('external_txn_id').nullable();
    table.jsonb('external_response').nullable();

    table.string('reference_no').nullable();
    table.text('remarks').nullable();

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

    // ⚡ Indexes (IMPORTANT)
    table.index(['user_id']);
    table.index(['investor_id']);
    table.index(['asset_id']);
    table.index(['request_id']);
    table.index(['status']);
    table.index(['type']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTable('transactions');
};
