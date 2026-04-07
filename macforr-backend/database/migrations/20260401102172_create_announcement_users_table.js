exports.up = function (knex) {
  return knex.schema.createTable('announcement_users', (table) => {
    table.bigIncrements('id').primary();

    // 🔗 Announcement
    table.bigInteger('announcement_id')
      .notNullable()
      .references('id')
      .inTable('announcements')
      .onDelete('CASCADE');

    // 👤 User
    table.bigInteger('user_id')
      .notNullable()
      .references('id')
      .inTable('users');

    // 👁️ Read tracking
    table.boolean('is_read').defaultTo(false);
    table.timestamp('read_at').nullable();

    // 📌 Delivery status
    table.enu('status', [
      'pending',
      'delivered',
      'failed'
    ]).defaultTo('pending');

    // 🔔 Notification linked (optional)
    table.bigInteger('notification_id')
      .nullable()
      .references('id')
      .inTable('notifications');

    // 🗑️ Soft delete
    table.timestamp('deleted_at').nullable();

    // ⏱️ Timestamps
    table.timestamps(true, true);

    // ⚡ Constraints & Indexes
    table.unique(['announcement_id', 'user_id']);
    table.index(['user_id']);
    table.index(['announcement_id']);
    table.index(['status']);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTable('announcement_users');
};