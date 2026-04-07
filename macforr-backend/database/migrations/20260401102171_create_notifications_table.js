exports.up = function (knex) {
  return knex.schema.createTable('notifications', (table) => {
    table.bigIncrements('id').primary();

    // 👤 User
    table.bigInteger('user_id')
      .notNullable()
      .references('id')
      .inTable('users');

    // 🔔 Type
    table.enu('type', [
      'announcement',
      'transaction',
      'investment',
      'loan',
      'support',
      'system'
    ]).notNullable();

    // 🔗 Reference
    table.bigInteger('reference_id').nullable();

    // 🏷️ Content (lightweight)
    table.string('title').notNullable();
    table.text('message').notNullable();

    // 🔗 Action link
    table.string('action_url').nullable();

    // 📊 Status
    table.boolean('is_read').defaultTo(false);
    table.boolean('is_sent').defaultTo(false);

    // ⏰ Scheduling
    table.timestamp('scheduled_at').nullable();

    // 📄 Extra
    table.jsonb('meta').nullable();

    // 🗑️ Soft delete
    table.timestamp('deleted_at').nullable();

    // ⏱️ Timestamps
    table.timestamps(true, true);

    // ⚡ Indexes
    table.index(['user_id']);
    table.index(['type']);
    table.index(['reference_id']);
    table.index(['is_read']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTable('notifications');
};