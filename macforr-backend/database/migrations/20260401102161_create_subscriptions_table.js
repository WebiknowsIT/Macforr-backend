exports.up = function (knex) {
  return knex.schema.createTable('subscriptions', (table) => {
    table.bigIncrements('id').primary();

    // 👤 Who subscribed
    table.bigInteger('user_id')
      .notNullable()
      .references('id')
      .inTable('users');

    table.enu('user_type', ['investor', 'corporate']).notNullable();

    // 🔗 Optional direct reference
    table.bigInteger('investor_id')
      .nullable()
      .references('id')
      .inTable('investors');

    table.bigInteger('corporate_id')
      .nullable()
      .references('id')
      .inTable('corporates');

    // 📦 Plan reference
    table.bigInteger('plan_id')
      .notNullable()
      .references('id')
      .inTable('subscription_plans');

    // 💰 Pricing snapshot (important)
    table.string('plan_name');
    table.decimal('amount', 10, 2);

    // 📅 Duration
    table.date('start_date').notNullable();
    table.date('end_date').notNullable();

    // 🔄 Status lifecycle
    table.enu('status', [
      'active',
      'expired',
      'cancelled',
      'pending'
    ]).defaultTo('pending');

    // 💳 Payment tracking
    table.string('payment_ref').nullable();
    table.string('payment_mode').nullable();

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
    table.index(['investor_id']);
    table.index(['corporate_id']);
    table.index(['plan_id']);
    table.index(['status']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTable('subscriptions');
};