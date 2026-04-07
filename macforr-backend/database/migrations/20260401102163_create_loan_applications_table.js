exports.up = function (knex) {
  return knex.schema.createTable('loan_applications', (table) => {
    table.bigIncrements('id').primary();

    table.bigInteger('user_id')
      .notNullable()
      .references('id')
      .inTable('users');

    table.bigInteger('loan_id')
      .references('id')
      .inTable('loans');

    // 💰 Requested details
    table.decimal('requested_amount', 14, 2).notNullable();
    table.integer('requested_tenure');

    // 📊 Approved details
    table.decimal('approved_amount', 14, 2).nullable();
    table.decimal('interest_rate', 5, 2).nullable();
    table.integer('tenure_months').nullable();

    table.decimal('emi_amount', 12, 2).nullable();
    table.decimal('total_payable', 14, 2).nullable();

    // 📅 Dates
    table.date('disbursed_at').nullable();
    table.date('start_date').nullable();
    table.date('end_date').nullable();

    // 🔄 Status lifecycle
    table.enu('status', [
      'applied',
      'under_review',
      'approved',
      'rejected',
      'disbursed',
      'active',
      'closed'
    ]).defaultTo('applied');

    // 🧾 Approval
    table.bigInteger('approved_by')
      .references('id')
      .inTable('users');

    table.timestamp('approved_at').nullable();

    table.text('rejection_reason').nullable();

    // 📄 extra
    table.jsonb('meta').nullable();

    // 🧾 audit
    table.bigInteger('created_by')
      .references('id')
      .inTable('users');

    table.bigInteger('updated_by')
      .references('id')
      .inTable('users');

    table.timestamps(true, true);
    table.timestamp('deleted_at').nullable();

    table.index(['user_id']);
    table.index(['status']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTable('loan_applications');
};