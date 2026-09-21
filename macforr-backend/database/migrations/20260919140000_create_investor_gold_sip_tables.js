/**
 * Macforr-owned SafeGold SIP plans + installment ledger.
 * SafeGold only receives buy verify/confirm per installment.
 */
exports.up = async function (knex) {
  await knex.schema.createTable('investor_gold_sips', (table) => {
    table.bigIncrements('id').primary();
    table
      .bigInteger('user_id')
      .notNullable()
      .references('id')
      .inTable('users')
      .onDelete('CASCADE');
    table.bigInteger('safegold_user_id').notNullable();
    table.string('metal', 16).notNullable().defaultTo('gold');
    table.enu('frequency', ['daily', 'weekly', 'monthly']).notNullable();
    table.decimal('amount_inr', 18, 2).notNullable();
    table.jsonb('payment_days').nullable(); // weekly: ["mon","thu"]
    table.integer('day_of_month').nullable(); // monthly: 1-28
    table
      .enu('status', ['active', 'paused', 'cancelled', 'completed'])
      .notNullable()
      .defaultTo('active');
    table.timestamp('starts_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('next_run_at').nullable();
    table.timestamp('paused_at').nullable();
    table.timestamp('cancelled_at').nullable();
    table.timestamps(true, true);
    table.timestamp('deleted_at').nullable();

    table.index(['user_id']);
    table.index(['status']);
    table.index(['next_run_at']);
  });

  await knex.schema.createTable('investor_gold_sip_installments', (table) => {
    table.bigIncrements('id').primary();
    table
      .bigInteger('sip_id')
      .notNullable()
      .references('id')
      .inTable('investor_gold_sips')
      .onDelete('CASCADE');
    table
      .bigInteger('user_id')
      .notNullable()
      .references('id')
      .inTable('users')
      .onDelete('CASCADE');
    table.decimal('amount_inr', 18, 2).notNullable();
    table.decimal('gold_amount', 18, 4).nullable();
    table.decimal('buy_price', 18, 2).nullable();
    table.string('rate_id', 64).nullable();
    table.bigInteger('safegold_tx_id').nullable();
    table.bigInteger('gold_transaction_id').nullable();
    table.string('payment_ref', 128).nullable();
    table
      .enu('status', [
        'pending',
        'payment_success',
        'payment_failed',
        'buy_verified',
        'buy_confirmed',
        'success',
        'failed',
        'refunded',
      ])
      .notNullable()
      .defaultTo('pending');
    table.string('failure_reason', 500).nullable();
    table.jsonb('buy_verify_response').nullable();
    table.jsonb('buy_confirm_response').nullable();
    table.jsonb('buy_status_response').nullable();
    table.timestamp('due_at').nullable();
    table.timestamp('completed_at').nullable();
    table.timestamps(true, true);
    table.timestamp('deleted_at').nullable();

    table.index(['sip_id']);
    table.index(['user_id']);
    table.index(['status']);
    table.index(['safegold_tx_id']);
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('investor_gold_sip_installments');
  await knex.schema.dropTableIfExists('investor_gold_sips');
};
