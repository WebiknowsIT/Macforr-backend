exports.up = function (knex) {
  return knex.schema.createTable('payments', (table) => {
    table.bigIncrements('id').primary();

    // 👤 Who paid
    table.bigInteger('user_id')
      .notNullable()
      .references('id')
      .inTable('users');

    // 🔗 Module reference (VERY IMPORTANT)
    table.enu('module', [
      'subscription',
      'investment',
      'loan',
      'wallet'
    ]).notNullable();

    table.bigInteger('reference_id').nullable();
    // e.g. subscription_id / loan_id / request_id

    // 💰 Amount
    table.decimal('amount', 14, 2).notNullable();

    // 💳 Payment type
    table.enu('payment_type', [
      'deposit',
      'withdrawal',
      'purchase',
      'refund'
    ]).notNullable();

    // 🔄 Direction
    table.enu('direction', ['credit', 'debit']).notNullable();

    // 📌 Status lifecycle
    table.enu('status', [
      'created',
      'pending',
      'success',
      'failed',
      'cancelled'
    ]).defaultTo('created');

    // 🌍 Payment gateway
    table.string('gateway').nullable(); // razorpay, stripe

    table.string('gateway_payment_id').nullable();
    table.string('gateway_order_id').nullable();
    table.string('gateway_signature').nullable();

    // 📄 Gateway response
    table.jsonb('gateway_response').nullable();

    // 🧾 Reference
    table.string('reference_no').nullable();
    table.text('remarks').nullable();

    // 🧾 Audit
    table.bigInteger('created_by')
      .references('id')
      .inTable('users');

    table.bigInteger('updated_by')
      .references('id')
      .inTable('users');

    // 🗑️ Soft delete
    table.timestamp('deleted_at').nullable();

    // ⏱️ Timestamps
    table.timestamps(true, true);

    // ⚡ Indexes
    table.index(['user_id']);
    table.index(['module']);
    table.index(['reference_id']);
    table.index(['status']);
    table.index(['gateway_payment_id']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTable('payments');
};