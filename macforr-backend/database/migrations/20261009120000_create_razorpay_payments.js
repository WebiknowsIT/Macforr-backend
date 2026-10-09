/**
 * Razorpay checkout orders for reel campaigns and SafeGold buys.
 * The existing `payments` ledger uses a fixed module enum and is left unchanged.
 */
exports.up = async function up(knex) {
  await knex.schema.createTable('razorpay_payments', (table) => {
    table.bigIncrements('id').primary();
    table.bigInteger('user_id').notNullable().references('id').inTable('users');
    table.string('purpose', 32).notNullable();
    table.string('reference_id', 64).notNullable();
    table.bigInteger('amount_paise').notNullable();
    table.string('currency', 8).notNullable().defaultTo('INR');
    table.string('status', 20).notNullable().defaultTo('created');
    table.string('razorpay_order_id', 64).nullable();
    table.string('razorpay_payment_id', 64).nullable();
    table.string('razorpay_signature', 128).nullable();
    table.jsonb('meta').nullable();
    table.timestamp('paid_at').nullable();
    table.timestamps(true, true);

    table.unique(['razorpay_order_id'], { indexName: 'razorpay_payments_order_unique' });
    table.index(['purpose', 'reference_id'], 'razorpay_payments_purpose_ref_index');
    table.index(['user_id']);
    table.index(['status']);
  });
};

exports.down = async function down(knex) {
  await knex.schema.dropTableIfExists('razorpay_payments');
};
