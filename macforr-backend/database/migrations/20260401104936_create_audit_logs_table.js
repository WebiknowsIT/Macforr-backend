exports.up = function (knex) {
  return knex.schema.createTable('audit_logs', (table) => {
    table.bigIncrements('id').primary();

    // 👤 Who performed action
    table.bigInteger('user_id')
      .nullable()
      .references('id')
      .inTable('users');

    table.enu('user_role', [
      'admin',
      'corporate',
      'investor',
      'system'
    ]).notNullable();

    // 📦 Module (VERY IMPORTANT)
    table.string('module').notNullable();
    // e.g. users, investments, loans, payments, kyc

    // 🎯 Action performed
    table.enu('action', [
      'create',
      'update',
      'delete',
      'approve',
      'reject',
      'login',
      'logout'
    ]).notNullable();

    // 🔗 Record reference
    table.bigInteger('reference_id').nullable();
    // e.g. user_id, loan_id, transaction_id

    table.string('reference_type').nullable();
    // e.g. 'user', 'loan', 'transaction'

    // 🔄 Data changes (VERY IMPORTANT)
    table.jsonb('old_data').nullable();
    table.jsonb('new_data').nullable();

    // 📊 Status of action
    table.enu('status', [
      'success',
      'failed'
    ]).defaultTo('success');

    // 🌐 Request info
    table.string('ip_address').nullable();
    table.string('user_agent').nullable();

    // 🧾 Additional metadata
    table.jsonb('meta').nullable();

    // 🗑️ Soft delete (optional, usually not used)
    table.timestamp('deleted_at').nullable();

    // ⏱️ Timestamp
    table.timestamp('created_at').defaultTo(knex.fn.now());

    // ⚡ Indexes (IMPORTANT)
    table.index(['user_id']);
    table.index(['module']);
    table.index(['action']);
    table.index(['reference_id']);
    table.index(['created_at']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTable('audit_logs');
};