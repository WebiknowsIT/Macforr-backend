exports.up = function (knex) {
  return knex.schema.createTable('support_tickets', (table) => {
    table.bigIncrements('id').primary();

    // 👤 Ticket creator
    table.bigInteger('created_by')
      .notNullable()
      .references('id')
      .inTable('users');

    // 👤 Assigned to (admin/corporate)
    table.bigInteger('assigned_to')
      .nullable()
      .references('id')
      .inTable('users');

    // 🎯 Type of communication
    table.enu('type', [
      'investor_admin',
      'corporate_admin',
      'investor_corporate'
    ]).notNullable();

    // 📌 Subject
    table.string('subject').notNullable();

    // 📊 Status
    table.enu('status', [
      'open',
      'in_progress',
      'resolved',
      'closed'
    ]).defaultTo('open');

    // ⚡ Priority
    table.enu('priority', [
      'low',
      'medium',
      'high'
    ]).defaultTo('medium');

    // 🧾 Audit
    table.bigInteger('created_by_user')
      .references('id')
      .inTable('users');

    table.bigInteger('updated_by')
      .references('id')
      .inTable('users');

    table.timestamp('deleted_at').nullable();
    table.timestamps(true, true);

    table.index(['created_by']);
    table.index(['assigned_to']);
    table.index(['status']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTable('support_tickets');
};